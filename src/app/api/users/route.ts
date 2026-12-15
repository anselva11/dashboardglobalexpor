import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { recordAuditLog, recordLoginAudit } from "@/lib/audit";
import {
  createSupabaseAdminClient,
  hasServiceRoleKey,
} from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireApiEmployee("manage_users");

    const [users, roles, permissions] = await Promise.all([
      prisma.user.findMany({
        where: { deletedAt: null },
        include: {
          userRoles: { include: { role: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.role.findMany({
        include: { rolePermissions: { include: { permission: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.permission.findMany({ orderBy: { key: "asc" } }),
    ]);

    return NextResponse.json({ users, roles, permissions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load users.";
    const status = message.startsWith("UNAUTHORIZED")
      ? 401
      : message.startsWith("FORBIDDEN")
      ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_users");
    const body = await request.json();

    // Mode 1: Approve / Reject / Suspend User & Assign Role
    if (body.action === "UPDATE_USER") {
      const { userId, status, roleSlug } = body as {
        userId: string;
        status?: "ACTIVE" | "REJECTED" | "SUSPENDED" | "PENDING_APPROVAL";
        roleSlug?: string;
      };

      const targetUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!targetUser) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }

      if (status) {
        await prisma.user.update({
          where: { id: userId },
          data: {
            status,
            approvedById: status === "ACTIVE" ? actor.id : targetUser.approvedById,
            approvedAt: status === "ACTIVE" ? new Date() : targetUser.approvedAt,
          },
        });

        if (status === "ACTIVE") {
          await recordLoginAudit({
            userId: targetUser.id,
            email: targetUser.email,
            eventType: "ACCOUNT_APPROVED",
            reason: `Approved by ${actor.email}`,
          });
        } else if (status === "REJECTED") {
          await recordLoginAudit({
            userId: targetUser.id,
            email: targetUser.email,
            eventType: "ACCOUNT_REJECTED",
            reason: `Rejected by ${actor.email}`,
          });
        }
      }

      if (roleSlug) {
        const role = await prisma.role.findUnique({ where: { slug: roleSlug } });
        if (!role) {
          return NextResponse.json({ error: "Invalid role." }, { status: 400 });
        }

        await prisma.userRole.deleteMany({ where: { userId } });
        await prisma.userRole.create({
          data: {
            userId,
            roleId: role.id,
            assignedById: actor.id,
          },
        });

        // Sync role claim to Supabase app_metadata (never user_metadata)
        if (hasServiceRoleKey()) {
          try {
            const admin = createSupabaseAdminClient();
            await admin.auth.admin.updateUserById(targetUser.authUserId, {
              app_metadata: { role: role.slug },
            });
          } catch (syncErr) {
            console.warn("Supabase app_metadata sync skipped:", syncErr);
          }
        }
      }

      await recordAuditLog({
        userId: actor.id,
        action: "USER_GOVERNANCE_UPDATED",
        entityType: "USER",
        entityId: userId,
        summary: `Updated user ${targetUser.email}: status=${status ?? "unchanged"}, role=${roleSlug ?? "unchanged"}.`,
      });

      return NextResponse.json({ message: "User updated successfully." });
    }

    // Mode 2: Toggle permission on a Role
    if (body.action === "TOGGLE_ROLE_PERMISSION") {
      const { roleId, permissionId, enabled } = body as {
        roleId: string;
        permissionId: string;
        enabled: boolean;
      };

      const role = await prisma.role.findUnique({ where: { id: roleId } });
      if (!role) {
        return NextResponse.json({ error: "Role not found." }, { status: 404 });
      }
      if (role.slug === "super_admin") {
        return NextResponse.json(
          { error: "Super Administrator permissions cannot be revoked." },
          { status: 400 }
        );
      }

      if (enabled) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId, permissionId } },
          update: {},
          create: { roleId, permissionId },
        });
      } else {
        await prisma.rolePermission.deleteMany({
          where: { roleId, permissionId },
        });
      }

      await recordAuditLog({
        userId: actor.id,
        action: "ROLE_PERMISSION_UPDATED",
        entityType: "ROLE",
        entityId: roleId,
        summary: `${enabled ? "Granted" : "Revoked"} permission ${permissionId} for role ${role.name}.`,
      });

      return NextResponse.json({ message: "Role permissions updated." });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update user.";
    const status = message.startsWith("UNAUTHORIZED")
      ? 401
      : message.startsWith("FORBIDDEN")
      ? 403
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
