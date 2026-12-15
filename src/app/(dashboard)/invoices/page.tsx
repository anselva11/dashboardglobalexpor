import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { InvoicesClient } from "@/components/finance/invoices-client";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const employee = await requireEmployee();
  const canView =
    hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");
  if (!canView) {
    redirect("/dashboard");
  }

  const [invoices, clients, transactions, settings] = await Promise.all([
    prisma.invoice.findMany({
      where: { deletedAt: null },
      include: {
        client: true,
        transaction: { select: { id: true, transactionCode: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.client.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, clientCode: true },
    }),
    prisma.transaction.findMany({
      where: { deletedAt: null },
      select: { id: true, transactionCode: true, transactionType: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.companySetting.findFirst(),
  ]);

  return (
    <InvoicesClient
      initialInvoices={serializeData(invoices)}
      clients={clients.map((c) => ({ id: c.id, label: `${c.companyName} (${c.clientCode})` }))}
      transactions={transactions.map((t) => ({
        id: t.id,
        label: `${t.transactionCode} (${t.transactionType.replace(/_/g, " ")})`,
      }))}
      companySettings={{
        companyName: settings?.companyName ?? "PT Global Expor Indonesia",
        address: settings?.address ?? null,
        npwp: settings?.npwp ?? null,
        bankDetails: settings?.bankDetails ?? null,
        defaultTaxRate: settings?.defaultTaxRate?.toString() ?? "11",
      }}
      canManageFinance={hasPermission(employee, "manage_financial_data")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
