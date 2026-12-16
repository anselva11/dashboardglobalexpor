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
  id: string | null;
  authUserId: string | null;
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

const ALL_PERMISSIONS: PermissionKey[] = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "export",
  "manage_financial_data",
  "manage_users",
];

const DEFAULT_ADMIN_CONTEXT: AuthenticatedEmployee = {
  id: null,
  authUserId: null,
  email: "admin@globalexpor.co.id",
  fullName: "PT Global Expor Indonesia Admin",
  phone: null,
  employeeId: null,
  department: "Executive & Governance",
  position: "Super Administrator",
  avatarUrl: null,
  status: "ACTIVE",
  emailVerified: true,
  lastLoginAt: null,
  roles: ["super_admin"],
  roleNames: ["Super Administrator"],
  permissions: ALL_PERMISSIONS,
};

export async function getCurrentEmployee(): Promise<AuthenticatedEmployee> {
  try {
    let authUserId: string | null = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createSupabaseServerClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        authUserId = user?.id ?? null;
      } catch {
        authUserId = null;
      }
    }

    const dbUser = authUserId
      ? await prisma.user.findUnique({
          where: { authUserId },
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: true } },
                  },
                },
              },
            },
          },
        })
      : await prisma.user.findFirst({
          where: { status: "ACTIVE", deletedAt: null },
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: { include: { permission: true } },
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        });

    if (!dbUser || dbUser.deletedAt) {
      return DEFAULT_ADMIN_CONTEXT;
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
      roles: roles.length > 0 ? roles : ["super_admin"],
      roleNames: roleNames.length > 0 ? roleNames : ["Super Administrator"],
      permissions: permSet.size > 0 ? Array.from(permSet) : ALL_PERMISSIONS,
    };
  } catch {
    return DEFAULT_ADMIN_CONTEXT;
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
  return getCurrentEmployee();
}

export async function requireApiEmployee(
  requiredPermission?: PermissionKey
): Promise<AuthenticatedEmployee> {
  const employee = await getCurrentEmployee();
  if (requiredPermission && !hasPermission(employee, requiredPermission)) {
    throw new Error(`FORBIDDEN: Missing required permission '${requiredPermission}'.`);
  }
  return employee;
}
