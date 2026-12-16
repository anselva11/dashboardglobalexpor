import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { profileUpdateSchema } from "@/lib/validators/auth";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee();
    if (!actor.id) {
      return NextResponse.json(
        { error: "No active employee record exists in database yet." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid profile input." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: actor.id },
      data: {
        fullName: parsed.data.fullName,
        phone: parsed.data.phone || null,
        department: parsed.data.department || null,
        position: parsed.data.position || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "PROFILE_UPDATED",
      entityType: "USER",
      entityId: actor.id,
      summary: `Employee ${actor.email} updated profile information.`,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update profile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
