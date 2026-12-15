"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Shield, Users as UsersIcon, XCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";

interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  employeeId: string | null;
  department: string | null;
  position: string | null;
  status: string;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  userRoles: Array<{ role: { id: string; name: string; slug: string } }>;
}

interface RoleRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  rolePermissions: Array<{ permissionId: string }>;
}

interface PermissionRecord {
  id: string;
  key: string;
  module: string;
  action: string;
  description: string | null;
}

export function UserManagementClient({
  initialUsers,
  roles,
  permissions,
}: {
  initialUsers: UserRecord[];
  roles: RoleRecord[];
  permissions: PermissionRecord[];
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [roleState, setRoleState] = useState(roles);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function updateUser(
    userId: string,
    payload: { status?: string; roleSlug?: string }
  ) {
    setBusyId(userId);
    setMessage(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_USER", userId, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error || "Update failed.");
        return;
      }

      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const nextRole = payload.roleSlug
            ? roles.find((r) => r.slug === payload.roleSlug)
            : null;
          return {
            ...u,
            status: payload.status ?? u.status,
            userRoles: nextRole ? [{ role: nextRole }] : u.userRoles,
          };
        })
      );
      setMessage("Employee permissions updated.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function togglePermission(
    roleId: string,
    permissionId: string,
    enabled: boolean
  ) {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TOGGLE_ROLE_PERMISSION",
        roleId,
        permissionId,
        enabled,
      }),
    });

    if (res.ok) {
      setRoleState((prev) =>
        prev.map((r) => {
          if (r.id !== roleId) return r;
          const nextPerms = enabled
            ? [...r.rolePermissions, { permissionId }]
            : r.rolePermissions.filter((rp) => rp.permissionId !== permissionId);
          return { ...r, rolePermissions: nextPerms };
        })
      );
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management & Role Permissions"
        description="Approve employee registrations, assign corporate roles, and configure RBAC permission matrices."
      />

      {message && (
        <div className="rounded-md border border-[#2874C7]/30 bg-[#2874C7]/5 px-4 py-2.5 text-xs text-[#102B50]">
          {message}
        </div>
      )}

      {/* Employee Directory & Approvals */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UsersIcon className="h-4 w-4 text-[#102B50]" />
            <CardTitle>Employee Accounts &amp; Approvals</CardTitle>
          </div>
          <CardDescription>
            Newly registered accounts remain in Pending Approval until verified and approved by a Super Administrator.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department / Position</th>
                  <th className="px-4 py-3">Email Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned Role</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const currentRoleSlug = u.userRoles[0]?.role.slug ?? "staff";
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                        {u.employeeId && (
                          <p className="text-[10px] font-mono text-slate-400">
                            ID: {u.employeeId}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{u.department || "—"}</p>
                        <p className="text-[11px] text-slate-500">{u.position || "—"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={u.emailVerified ? "success" : "warning"}>
                          {u.emailVerified ? "Verified" : "Unverified"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusBadgeVariant(u.status)}>
                          {u.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={currentRoleSlug}
                          disabled={busyId === u.id}
                          onChange={(e) =>
                            updateUser(u.id, { roleSlug: e.target.value })
                          }
                          className="h-8 text-xs w-44"
                        >
                          {roleState.map((r) => (
                            <option key={r.id} value={r.slug}>
                              {r.name}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {formatDate(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {u.status !== "ACTIVE" && (
                            <Button
                              size="sm"
                              variant="accent"
                              disabled={busyId === u.id}
                              onClick={() => updateUser(u.id, { status: "ACTIVE" })}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                          )}
                          {u.status === "PENDING_APPROVAL" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === u.id}
                              onClick={() => updateUser(u.id, { status: "REJECTED" })}
                            >
                              <XCircle className="h-3.5 w-3.5 text-red-700" />
                              Reject
                            </Button>
                          )}
                          {u.status === "ACTIVE" && currentRoleSlug !== "super_admin" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busyId === u.id}
                              onClick={() => updateUser(u.id, { status: "SUSPENDED" })}
                            >
                              Suspend
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Role Permissions Matrix */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#102B50]" />
            <CardTitle>Role &amp; Permission Configuration Matrix</CardTitle>
          </div>
          <CardDescription>
            Sensitive financial, banking, and user governance permissions are controlled server-side and enforced by PostgreSQL Row Level Security.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                  <th className="px-4 py-3">Role</th>
                  {permissions.map((perm) => (
                    <th key={perm.id} className="px-3 py-3 text-center">
                      {perm.key.replace(/_/g, " ")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roleState.map((role) => (
                  <tr key={role.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#102B50]">{role.name}</p>
                      <p className="text-[11px] text-slate-500">{role.description}</p>
                    </td>
                    {permissions.map((perm) => {
                      const has = role.rolePermissions.some(
                        (rp) => rp.permissionId === perm.id
                      );
                      return (
                        <td key={perm.id} className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={has}
                            disabled={role.slug === "super_admin"}
                            onChange={(e) =>
                              togglePermission(role.id, perm.id, e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#102B50] focus:ring-[#2874C7] cursor-pointer disabled:opacity-60"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
