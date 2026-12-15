"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function SignUpPage() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    employeeId: "",
    department: "",
    position: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const raw = await res.text();
      let json: { error?: string; message?: string } = {};
      try {
        json = raw ? JSON.parse(raw) : {};
      } catch {
        setError(`Server returned invalid response (HTTP ${res.status}). Check deployment configuration.`);
        return;
      }

      if (!res.ok) {
        setError(json.error || `Registration failed (HTTP ${res.status}).`);
        return;
      }

      setSuccessMessage(json.message ?? "Registration submitted.");
    } catch {
      setError("Network error while submitting registration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Employee Registration"
      subtitle="New accounts require email verification and Super Administrator approval before access is granted."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Registration Submitted (Pending Approval)</p>
              <p className="mt-1 leading-relaxed">{successMessage}</p>
            </div>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link href="/auth/sign-in">Return to Sign In</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Employee full legal name"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="email">Work Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@globalexpor.co.id"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+62 812..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="employeeId">Employee ID</Label>
              <Input
                id="employeeId"
                required
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="GEI-EMP-001"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Export-Import Operations"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="position">Position / Title</Label>
            <Input
              id="position"
              required
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              placeholder="Trade Specialist"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 10 chars, A-z, 0-9"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                required
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter password"
              />
            </div>
          </div>

          <p className="rounded bg-slate-50 p-2.5 text-[11px] text-slate-600">
            Security Notice: Public registration creates a standard{" "}
            <strong>Pending Approval</strong> request. Privileged roles are assigned
            exclusively by the Super Administrator.
          </p>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Submitting Registration..." : "Submit Registration"}
          </Button>
        </form>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
        Already registered?{" "}
        <Link href="/auth/sign-in" className="font-medium text-[#2874C7] hover:underline">
          Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
