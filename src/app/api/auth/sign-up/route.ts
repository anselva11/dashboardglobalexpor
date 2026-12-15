import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import { signUpSchema } from "@/lib/validators/auth";
import { recordAuditLog, recordLoginAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  if (
    !process.env.DATABASE_URL &&
    !process.env.PRISMA_DATABASE_URL &&
    !process.env.POSTGRES_PRISMA_URL &&
    !process.env.POSTGRES_URL
  ) {
    return NextResponse.json(
      {
        error:
          "PostgreSQL DATABASE_URL is not configured in environment variables yet. Add DATABASE_URL, then run `npm run prisma:push` and `npm run prisma:seed`.",
      },
      { status: 503 }
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const body = await request.json();
    const parsed = signUpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid registration input." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();

    // Prevent duplicate registrations by email or employee ID
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { employeeId: parsed.data.employeeId }],
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.email === email
              ? "An account with this work email already exists."
              : "This Employee ID is already registered.",
        },
        { status: 409 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const { data, error } = await supabase.auth.signUp({
      email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${appUrl}/api/auth/callback?next=/auth/pending-approval`,
        data: {
          full_name: parsed.data.fullName,
          employee_id: parsed.data.employeeId,
        },
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "Failed to create authentication account." },
        { status: 400 }
      );
    }

    // Strictly create public user with PENDING_APPROVAL and lowest privilege role (staff)
    const staffRole = await prisma.role.findUnique({ where: { slug: "staff" } });

    const createdUser = await prisma.user.create({
      data: {
        authUserId: data.user.id,
        email,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        employeeId: parsed.data.employeeId,
        department: parsed.data.department,
        position: parsed.data.position,
        status: "PENDING_APPROVAL",
        emailVerified: Boolean(data.user.email_confirmed_at),
        ...(staffRole
          ? {
              userRoles: {
                create: { roleId: staffRole.id },
              },
            }
          : {}),
      },
    });

    await recordLoginAudit({
      userId: createdUser.id,
      email,
      eventType: "ACCOUNT_REGISTERED",
      ipAddress: ip,
      userAgent,
      reason: "Self-registration pending email verification & Super Admin approval",
    });

    await recordAuditLog({
      userId: createdUser.id,
      action: "USER_REGISTERED",
      entityType: "USER",
      entityId: createdUser.id,
      summary: `New employee registration submitted by ${parsed.data.fullName} (${email}) for ${parsed.data.department}.`,
      ipAddress: ip,
    });

    return NextResponse.json(
      {
        message:
          "Registration submitted. Please verify your work email address; a Super Administrator will then review and approve your account.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Sign-up error:", err);
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("does not exist") || msg.includes("P2021")) {
      return NextResponse.json(
        {
          error:
            "Database tables have not been pushed yet. Run `npm run prisma:push` and `npm run prisma:seed` first.",
        },
        { status: 503 }
      );
    }
    if (msg.includes("Can't reach database") || msg.includes("P1001")) {
      return NextResponse.json(
        {
          error:
            "Cannot connect to PostgreSQL database. Verify DATABASE_URL and DIRECT_URL in .env.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Unable to process registration." },
      { status: 500 }
    );
  }
}
