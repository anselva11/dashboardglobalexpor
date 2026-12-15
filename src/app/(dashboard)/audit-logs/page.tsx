import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const employee = await requireEmployee();
  if (!hasPermission(employee, "manage_users") && !hasRole(employee, "director")) {
    redirect("/dashboard");
  }

  const [activityLogs, loginLogs] = await Promise.all([
    prisma.auditLog.findMany({
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.loginAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Audit Trails"
        description="Immutable activity and authentication logs tracking logins, approvals, master data edits, and financial actions."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#102B50]" />
              <CardTitle>System Activity Audit Trail</CardTitle>
            </div>
            <CardDescription>Last 100 operational &amp; governance events</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {activityLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No activity logs recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {activityLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="navy">{log.action}</Badge>
                      <span className="text-[10px] text-slate-400">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-800">{log.summary}</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      Actor: {log.user?.email ?? "System CLI"} &bull; Entity:{" "}
                      {log.entityType}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Authentication &amp; Login Events</CardTitle>
            <CardDescription>Successful logins, failed attempts, registrations, and approvals</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {loginLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No authentication events logged yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {loginLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <Badge variant={statusBadgeVariant(log.eventType)}>
                        {log.eventType.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-[10px] text-slate-400">
                        {formatDate(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">{log.email}</p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      IP: {log.ipAddress || "—"} {log.reason ? `• ${log.reason}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
