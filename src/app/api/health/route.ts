import { NextResponse } from "next/server";
import { hasDatabaseUrl, prisma } from "@/lib/prisma";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  let databaseConnected = false;

  if (hasDatabaseUrl()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseConnected = true;
    } catch {
      databaseConnected = false;
    }
  }

  return NextResponse.json({
    status: supabaseConfigured && databaseConnected ? "ready" : "setup_required",
    supabaseConfigured,
    databaseConnected,
  });
}
