import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  let databaseConnected = false;

  const hasDbUrl = Boolean(
    process.env.DATABASE_URL ||
      process.env.PRISMA_DATABASE_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL
  );
  if (hasDbUrl) {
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
