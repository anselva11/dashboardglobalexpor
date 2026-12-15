import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { UserManagementClient } from "@/components/users/user-management-client";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const employee = await requireEmployee();
  if (!hasPermission(employee, "manage_users")) {
    redirect("/dashboard");
  }

  const [users, roles, permissions] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      include: { userRoles: { include: { role: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.role.findMany({
      include: { rolePermissions: true },
      orderBy: { name: "asc" },
    }),
    prisma.permission.findMany({ orderBy: { key: "asc" } }),
  ]);

  return (
    <UserManagementClient
      initialUsers={serializeData(users)}
      roles={serializeData(roles)}
      permissions={serializeData(permissions)}
    />
  );
}
