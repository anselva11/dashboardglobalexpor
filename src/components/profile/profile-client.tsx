"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Lock, User } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import type { AuthenticatedEmployee } from "@/lib/auth/session";

export function ProfileClient({ employee }: { employee: AuthenticatedEmployee }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(employee.fullName);
  const [phone, setPhone] = useState(employee.phone ?? "");
  const [department, setDepartment] = useState(employee.department ?? "");
  const [position, setPosition] = useState(employee.position ?? "");
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, department, position }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileMsg({ type: "err", text: json.error || "Update failed." });
        return;
      }
      setProfileMsg({ type: "ok", text: "Profile updated successfully." });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    if (newPassword.length < 10 || newPassword !== confirmPassword) {
      setPwdMsg({
        type: "err",
        text: "Passwords must match and be at least 10 characters.",
      });
      return;
    }

    setChangingPwd(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwdMsg({ type: "err", text: error.message });
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPwdMsg({ type: "ok", text: "Password changed successfully." });
    } catch (err) {
      setPwdMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to change password.",
      });
    } finally {
      setChangingPwd(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Profile & Security"
        description="Manage your PT Global Expor Indonesia account profile, role details, and password."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Account Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#102B50]" />
              <CardTitle>Account Summary</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Account Status</span>
              <Badge variant={statusBadgeVariant(employee.status)}>
                {employee.status}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Work Email</span>
              <span className="font-medium text-slate-800">{employee.email}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Employee ID</span>
              <span className="font-mono text-slate-800">{employee.employeeId || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Assigned Role(s)</span>
              <span className="font-medium text-[#102B50]">
                {employee.roleNames.join(", ") || "Staff"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Last Login</span>
              <span className="text-slate-700">{formatDate(employee.lastLoginAt)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Edit Profile */}
        <Card>
          <CardHeader>
            <CardTitle>Profile Details</CardTitle>
            <CardDescription>Update contact and department details</CardDescription>
          </CardHeader>
          <CardContent>
            {profileMsg && (
              <div
                className={`mb-3 flex items-center gap-2 rounded p-2.5 text-xs ${
                  profileMsg.type === "ok"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-red-800"
                }`}
              >
                {profileMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}
            <form onSubmit={saveProfile} className="space-y-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone Number</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Position</Label>
                <Input
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#102B50]" />
              <CardTitle>Change Password</CardTitle>
            </div>
            <CardDescription>Minimum 10 characters required</CardDescription>
          </CardHeader>
          <CardContent>
            {pwdMsg && (
              <div
                className={`mb-3 flex items-center gap-2 rounded p-2.5 text-xs ${
                  pwdMsg.type === "ok"
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-red-800"
                }`}
              >
                {pwdMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <span>{pwdMsg.text}</span>
              </div>
            )}
            <form onSubmit={changePassword} className="space-y-3">
              <div className="space-y-1">
                <Label>New Password</Label>
                <Input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Confirm Password</Label>
                <Input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <Button type="submit" size="sm" variant="outline" disabled={changingPwd}>
                {changingPwd ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
