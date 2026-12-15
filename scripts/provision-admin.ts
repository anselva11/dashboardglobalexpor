/**
 * PT Global Expor Indonesia — Secure Super Administrator Provisioning Script
 *
 * Usage:
 *   ADMIN_EMAIL="admin@company.co.id" \
 *   ADMIN_PASSWORD="StrongPassword!123" \
 *   ADMIN_FULL_NAME="System Administrator" \
 *   npx tsx scripts/provision-admin.ts
 *
 * Never hardcode administrator credentials or passwords in the codebase.
 */

import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const prisma = new PrismaClient();

async function promptIfMissing(envKey: string, label: string): Promise<string> {
  const existing = process.env[envKey]?.trim();
  if (existing) return existing;

  const rl = readline.createInterface({ input, output });
  try {
    const answer = (await rl.question(`${label}: `)).trim();
    if (!answer) {
      throw new Error(`${label} is required.`);
    }
    return answer;
  } finally {
    rl.close();
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY in environment."
    );
  }

  const email = (await promptIfMissing("ADMIN_EMAIL", "Super Admin Work Email")).toLowerCase();
  const fullName = await promptIfMissing("ADMIN_FULL_NAME", "Super Admin Full Name");
  const password = await promptIfMissing("ADMIN_PASSWORD", "Super Admin Password (min 12 chars)");

  if (password.length < 12) {
    throw new Error("Super Admin password must be at least 12 characters.");
  }

  const superAdminRole = await prisma.role.findUnique({
    where: { slug: "super_admin" },
  });

  if (!superAdminRole) {
    throw new Error(
      "System role 'super_admin' not found. Run `npm run prisma:seed` before provisioning an admin."
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new Error(`A user record for ${email} already exists.`);
  }

  let authUserId: string;
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: {
      role: "super_admin",
      provisioned: true,
    },
    user_metadata: {
      full_name: fullName,
    },
  });

  if (authData?.user) {
    authUserId = authData.user.id;
  } else if (authError?.message?.toLowerCase().includes("already")) {
    const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
    if (listErr) {
      throw new Error(`Failed to look up existing Auth user: ${listErr.message}`);
    }
    const found = listData.users.find((u) => u.email?.toLowerCase() === email);
    if (!found) {
      throw new Error(`Auth reported user exists, but ${email} was not found.`);
    }
    await supabaseAdmin.auth.admin.updateUserById(found.id, {
      password,
      email_confirm: true,
      app_metadata: { role: "super_admin", provisioned: true },
      user_metadata: { full_name: fullName },
    });
    authUserId = found.id;
  } else {
    throw new Error(`Supabase Auth creation failed: ${authError?.message ?? "Unknown error"}`);
  }

  const createdUser = await prisma.user.create({
    data: {
      authUserId,
      email,
      fullName,
      department: "Executive & Governance",
      position: "Super Administrator",
      status: "ACTIVE",
      emailVerified: true,
      approvedAt: new Date(),
      userRoles: {
        create: {
          roleId: superAdminRole.id,
        },
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: createdUser.id,
      action: "PROVISION_SUPER_ADMIN",
      entityType: "USER",
      entityId: createdUser.id,
      summary: `Provisioned initial Super Administrator account (${email}) via secure CLI.`,
    },
  });

  console.log(`Super Administrator provisioned successfully: ${createdUser.email} (ID: ${createdUser.id})`);
}

main()
  .catch((err) => {
    console.error("Provisioning failed:", err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
