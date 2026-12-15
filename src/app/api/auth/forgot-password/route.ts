import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { forgotPasswordSchema } from "@/lib/validators/auth";
import { checkLoginRateLimit, recordFailedLoginAttempt } from "@/lib/auth/rate-limit";
import { recordLoginAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid email." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const rateKey = `pwd-reset:${ip}:${email}`;
    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many password reset requests. Please try again later." },
        { status: 429 }
      );
    }

    recordFailedLoginAttempt(rateKey);

    const supabase = await createSupabaseServerClient();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/api/auth/callback?next=/auth/reset-password`,
    });

    await recordLoginAudit({
      email,
      eventType: "PASSWORD_RESET_REQUEST",
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      message:
        "If an account exists for that work email, a password recovery link has been sent.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to initiate password recovery." },
      { status: 500 }
    );
  }
}
