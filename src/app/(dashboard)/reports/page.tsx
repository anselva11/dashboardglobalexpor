import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { ReportsClient } from "@/components/reports/reports-client";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const employee = await requireEmployee();
  const canViewFinance =
    hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");

  const [transactions, settings] = await Promise.all([
    prisma.transaction.findMany({
      where: { deletedAt: null },
      include: {
        supplier: { select: { companyName: true } },
        buyer: { select: { companyName: true } },
        product: { select: { name: true } },
      },
      orderBy: { transactionDate: "desc" },
    }),
    prisma.companySetting.findFirst(),
  ]);

  const mapped = transactions.map((t) => ({
    id: t.id,
    transactionCode: t.transactionCode,
    transactionDate: t.transactionDate.toISOString(),
    transactionType: t.transactionType,
    currency: t.currency,
    exchangeRate: t.exchangeRate.toString(),
    revenue: canViewFinance ? t.revenue.toString() : "0",
    operationalCost: canViewFinance ? t.operationalCost.toString() : "0",
    grossProfit: canViewFinance ? t.grossProfit.toString() : "0",
    netProfit: canViewFinance ? t.netProfit.toString() : "0",
    transactionStatus: t.transactionStatus,
    paymentStatus: t.paymentStatus,
    supplierName: t.supplier?.companyName ?? null,
    buyerName: t.buyer?.companyName ?? null,
    productName: t.product?.name ?? null,
  }));

  return (
    <ReportsClient
      transactions={serializeData(mapped)}
      defaultCurrency={settings?.defaultCurrency ?? "USD"}
      canViewFinance={canViewFinance}
      canExport={hasPermission(employee, "export")}
    />
  );
}
