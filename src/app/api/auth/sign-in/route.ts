import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { signInSchema } from "@/lib/validators/auth";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from "@/lib/auth/rate-limit";
import { recordLoginAudit } from "@/lib/audit";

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
    const parsed = signInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid login input." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const rateKey = `${ip}:${email}`;
    const rateCheck = checkLoginRateLimit(rateKey);

    if (!rateCheck.allowed) {
      await recordLoginAudit({
        email,
        eventType: "LOGIN_FAILED",
        ipAddress: ip,
        userAgent,
        reason: "Rate limit exceeded",
      });
      return NextResponse.json(
        {
          error: `Too many failed sign-in attempts. Please retry in ${Math.ceil(
            rateCheck.retryAfterSeconds / 60
          )} minute(s).`,
        },
        { status: 429 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      recordFailedLoginAttempt(rateKey);
      await recordLoginAudit({
        email,
        eventType: "LOGIN_FAILED",
        ipAddress: ip,
        userAgent,
        reason: error?.message ?? "Invalid credentials",
      });
      return NextResponse.json(
        { error: "Invalid work email or password." },
        { status: 401 }
      );
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error: "Email verification required. Please check your inbox and verify your work email before signing in.",
          code: "EMAIL_NOT_VERIFIED",
        },
        { status: 403 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { authUserId: data.user.id },
    });

    if (!dbUser || dbUser.deletedAt) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Employee profile not found. Contact Super Administrator." },
        { status: 403 }
      );
    }

    if (dbUser.status === "PENDING_APPROVAL") {
      return NextResponse.json(
        {
          error: "Your account is awaiting Super Administrator approval.",
          code: "PENDING_APPROVAL",
        },
        { status: 403 }
      );
    }

    if (dbUser.status !== "ACTIVE") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: `Account status is ${dbUser.status}. Access denied.` },
        { status: 403 }
      );
    }

    clearLoginRateLimit(rateKey);

    await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        emailVerified: true,
        lastLoginAt: new Date(),
      },
    });

    await recordLoginAudit({
      userId: dbUser.id,
      email,
      eventType: "LOGIN_SUCCESS",
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      message: "Signed in successfully.",
      redirectTo: "/dashboard",
    });
  } catch (err) {
    console.error("Sign-in error:", err);
    return NextResponse.json(
      { error: "Unable to process sign-in request." },
      { status: 500 }
    );
  }
}
