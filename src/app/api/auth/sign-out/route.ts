import { NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentEmployee } from "@/lib/auth/session";
import { recordLoginAudit } from "@/lib/audit";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ message: "Signed out." });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const employee = await getCurrentEmployee();
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();

    if (employee) {
      await recordLoginAudit({
        userId: employee.id,
        email: employee.email,
        eventType: "LOGOUT",
        ipAddress: ip,
        userAgent,
      });
    }

    return NextResponse.json({ message: "Signed out successfully." });
  } catch {
    return NextResponse.json({ message: "Signed out." });
  }
}
