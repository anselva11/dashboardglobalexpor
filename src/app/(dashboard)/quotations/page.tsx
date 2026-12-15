import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { QuotationsClient } from "@/components/finance/quotations-client";

export const dynamic = "force-dynamic";

export default async function QuotationsPage() {
  const employee = await requireEmployee();
  const [quotations, clients, settings] = await Promise.all([
    prisma.quotation.findMany({
      where: { deletedAt: null },
      include: {
        client: true,
        items: true,
        convertedTransaction: { select: { id: true, transactionCode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.client.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, clientCode: true },
    }),
    prisma.companySetting.findFirst(),
  ]);

  return (
    <QuotationsClient
      initialQuotations={serializeData(quotations)}
      clients={clients.map((c) => ({ id: c.id, label: `${c.companyName} (${c.clientCode})` }))}
      companySettings={{
        companyName: settings?.companyName ?? "PT Global Expor Indonesia",
        address: settings?.address ?? null,
        npwp: settings?.npwp ?? null,
        defaultTaxRate: settings?.defaultTaxRate?.toString() ?? "11",
      }}
      canCreate={hasPermission(employee, "create")}
      canApprove={hasPermission(employee, "approve")}
      canDelete={hasPermission(employee, "delete")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
