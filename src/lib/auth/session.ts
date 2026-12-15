import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export type PermissionKey =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "export"
  | "manage_financial_data"
  | "manage_users";

export type RoleSlug =
  | "super_admin"
  | "director"
  | "finance"
  | "trading_manager"
  | "export_import_ops"
  | "business_development"
  | "staff";

export interface AuthenticatedEmployee {
  id: string;
  authUserId: string;
  email: string;
  fullName: string;
  phone: string | null;
  employeeId: string | null;
  department: string | null;
  position: string | null;
  avatarUrl: string | null;
  status: string;
  emailVerified: boolean;
  lastLoginAt: Date | null;
  roles: string[];
  roleNames: string[];
  permissions: PermissionKey[];
}

export async function getCurrentEmployee(): Promise<AuthenticatedEmployee | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    const dbUser = await prisma.user.findUnique({
      where: { authUserId: user.id },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!dbUser || dbUser.deletedAt) {
      return null;
    }

    const roles = dbUser.userRoles.map((ur) => ur.role.slug);
    const roleNames = dbUser.userRoles.map((ur) => ur.role.name);
    const permSet = new Set<PermissionKey>();

    for (const ur of dbUser.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permSet.add(rp.permission.key as PermissionKey);
      }
    }

    return {
      id: dbUser.id,
      authUserId: dbUser.authUserId,
      email: dbUser.email,
      fullName: dbUser.fullName,
      phone: dbUser.phone,
      employeeId: dbUser.employeeId,
      department: dbUser.department,
      position: dbUser.position,
      avatarUrl: dbUser.avatarUrl,
      status: dbUser.status,
      emailVerified: dbUser.emailVerified,
      lastLoginAt: dbUser.lastLoginAt,
      roles,
      roleNames,
      permissions: Array.from(permSet),
    };
  } catch {
    return null;
  }
}

export function hasPermission(
  employee: AuthenticatedEmployee | null | undefined,
  permission: PermissionKey
): boolean {
  if (!employee || employee.status !== "ACTIVE") return false;
  if (employee.roles.includes("super_admin")) return true;
  return employee.permissions.includes(permission);
}

export function hasRole(
  employee: AuthenticatedEmployee | null | undefined,
  role: RoleSlug
): boolean {
  if (!employee || employee.status !== "ACTIVE") return false;
  return employee.roles.includes(role);
}

export async function requireEmployee(): Promise<AuthenticatedEmployee> {
  const employee = await getCurrentEmployee();
  if (!employee) {
    redirect("/auth/sign-in");
  }
  if (!employee.emailVerified) {
    redirect("/auth/verify-email");
  }
  if (employee.status !== "ACTIVE") {
    redirect("/auth/pending-approval");
  }
  return employee;
}

export async function requireApiEmployee(
  requiredPermission?: PermissionKey
): Promise<AuthenticatedEmployee> {
  const employee = await getCurrentEmployee();
  if (!employee) {
    throw new Error("UNAUTHORIZED: Authentication required.");
  }
  if (!employee.emailVerified) {
    throw new Error("FORBIDDEN: Email verification required.");
  }
  if (employee.status !== "ACTIVE") {
    throw new Error("FORBIDDEN: Account is pending Super Administrator approval or suspended.");
  }
  if (requiredPermission && !hasPermission(employee, requiredPermission)) {
    throw new Error(`FORBIDDEN: Missing required permission '${requiredPermission}'.`);
  }
  return employee;
}
