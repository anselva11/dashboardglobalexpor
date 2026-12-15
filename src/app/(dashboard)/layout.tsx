import React from "react";
import { requireEmployee } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const employee = await requireEmployee();

  return <DashboardShell employee={employee}>{children}</DashboardShell>;
}
