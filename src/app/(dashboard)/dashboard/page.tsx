import Decimal from "decimal.js";
import { hasDatabaseUrl, prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import {
  ExecutiveDashboard,
  type DashboardMetrics,
} from "@/components/dashboard/executive-dashboard";

export const dynamic = "force-dynamic";

function buildEmptyMetrics(canViewFinance: boolean): DashboardMetrics {
  return {
    canViewFinance,
    defaultCurrency: "USD",
    businessOverview: {
      totalSuppliers: 0,
      totalBuyers: 0,
      totalClients: 0,
      totalProducts: 0,
      totalHsCodes: 0,
      activeTransactions: 0,
      exportTransactions: 0,
      importTransactions: 0,
      undernameProjects: 0,
      brokerageProjects: 0,
    },
    financialOverview: {
      totalRevenue: "0.00",
      totalExpenses: "0.00",
      grossProfit: "0.00",
      netProfit: "0.00",
      accountsReceivable: "0.00",
      accountsPayable: "0.00",
      outstandingPayments: "0.00",
    },
    monthlyFinancialSeries: [],
    exportVsImportSeries: [],
    serviceRevenueSeries: [],
    transactionStatusSeries: [],
    supplierPerformance: [],
    buyerActivity: [],
  };
}

export default async function DashboardPage() {
  const employee = await requireEmployee();
  const canViewFinance =
    hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");

  if (!hasDatabaseUrl()) {
    return (
      <ExecutiveDashboard
        metrics={buildEmptyMetrics(canViewFinance)}
        dbWarning="PostgreSQL DATABASE_URL is not configured in this deployment's Environment Variables yet. Add DATABASE_URL (and Supabase Storage keys) in Vercel Project Settings -> Environment Variables, then redeploy."
      />
    );
  }

  try {
    const [
      totalSuppliers,
      totalBuyers,
      totalClients,
      totalProducts,
      totalHsCodes,
      activeTransactions,
      exportTransactions,
      importTransactions,
      undernameProjects,
      brokerageProjects,
      settings,
      transactions,
      invoices,
      expenses,
      payments,
      suppliers,
      buyers,
    ] = await Promise.all([
      prisma.supplier.count({ where: { deletedAt: null } }),
      prisma.buyer.count({ where: { deletedAt: null } }),
      prisma.client.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.hsCode.count({ where: { deletedAt: null } }),
      prisma.transaction.count({
        where: {
          deletedAt: null,
          transactionStatus: { notIn: ["CANCELLED", "COMPLETED"] },
        },
      }),
      prisma.transaction.count({
        where: {
          deletedAt: null,
          transactionType: { in: ["EXPORT_TRADING", "UNDERNAME_EXPORT"] },
        },
      }),
      prisma.transaction.count({
        where: {
          deletedAt: null,
          transactionType: { in: ["IMPORT_TRADING", "UNDERNAME_IMPORT"] },
        },
      }),
      prisma.undernameProject.count({ where: { deletedAt: null } }),
      prisma.brokerageProject.count({ where: { deletedAt: null } }),
      prisma.companySetting.findFirst(),
      prisma.transaction.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          transactionDate: true,
          transactionType: true,
          transactionStatus: true,
          revenue: true,
          operationalCost: true,
          grossProfit: true,
          netProfit: true,
          exchangeRate: true,
        },
      }),
      canViewFinance
        ? prisma.invoice.findMany({
            where: { deletedAt: null },
            select: {
              totalAmount: true,
              paidAmount: true,
              paymentStatus: true,
              exchangeRate: true,
            },
          })
        : Promise.resolve([]),
      canViewFinance
        ? prisma.expense.findMany({
            where: { deletedAt: null, isThirdPartyDisbursement: false },
            select: { baseCurrencyAmount: true, paymentStatus: true, expenseDate: true },
          })
        : Promise.resolve([]),
      canViewFinance
        ? prisma.payment.findMany({
            where: { deletedAt: null, status: { not: "CANCELLED" } },
            select: { direction: true, baseCurrencyAmount: true, status: true },
          })
        : Promise.resolve([]),
      prisma.supplier.findMany({
        where: { deletedAt: null },
        take: 5,
        select: {
          id: true,
          companyName: true,
          country: true,
          _count: { select: { transactions: true } },
        },
        orderBy: { transactions: { _count: "desc" } },
      }),
      prisma.buyer.findMany({
        where: { deletedAt: null },
        take: 5,
        select: {
          id: true,
          companyName: true,
          country: true,
          _count: { select: { transactions: true } },
        },
        orderBy: { transactions: { _count: "desc" } },
      }),
    ]);

    let totalRevenue = new Decimal(0);
    let totalExpenses = new Decimal(0);
    let grossProfit = new Decimal(0);
    let netProfit = new Decimal(0);
    let accountsReceivable = new Decimal(0);
    let accountsPayable = new Decimal(0);

    const monthMap = new Map<
      string,
      { month: string; revenue: Decimal; expenses: Decimal; netProfit: Decimal }
    >();

    if (canViewFinance) {
      for (const txn of transactions) {
        const rate = new Decimal(txn.exchangeRate.toString());
        const rev = new Decimal(txn.revenue.toString()).times(rate);
        const cost = new Decimal(txn.operationalCost.toString()).times(rate);
        const gp = new Decimal(txn.grossProfit.toString()).times(rate);
        const np = new Decimal(txn.netProfit.toString()).times(rate);

        totalRevenue = totalRevenue.plus(rev);
        totalExpenses = totalExpenses.plus(cost);
        grossProfit = grossProfit.plus(gp);
        netProfit = netProfit.plus(np);

        const mKey = txn.transactionDate.toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
        });
        const existing = monthMap.get(mKey) ?? {
          month: mKey,
          revenue: new Decimal(0),
          expenses: new Decimal(0),
          netProfit: new Decimal(0),
        };
        existing.revenue = existing.revenue.plus(rev);
        existing.expenses = existing.expenses.plus(cost);
        existing.netProfit = existing.netProfit.plus(np);
        monthMap.set(mKey, existing);
      }

      for (const exp of expenses) {
        const amt = new Decimal(exp.baseCurrencyAmount.toString());
        totalExpenses = totalExpenses.plus(amt);
        netProfit = netProfit.minus(amt);
        if (exp.paymentStatus !== "PAID") {
          accountsPayable = accountsPayable.plus(amt);
        }
        const mKey = exp.expenseDate.toLocaleDateString("en-US", {
          month: "short",
          year: "2-digit",
        });
        const existing = monthMap.get(mKey) ?? {
          month: mKey,
          revenue: new Decimal(0),
          expenses: new Decimal(0),
          netProfit: new Decimal(0),
        };
        existing.expenses = existing.expenses.plus(amt);
        existing.netProfit = existing.netProfit.minus(amt);
        monthMap.set(mKey, existing);
      }

      for (const inv of invoices) {
        const rate = new Decimal(inv.exchangeRate.toString());
        const remaining = new Decimal(inv.totalAmount.toString())
          .minus(new Decimal(inv.paidAmount.toString()))
          .times(rate);
        if (remaining.gt(0) && inv.paymentStatus !== "CANCELLED") {
          accountsReceivable = accountsReceivable.plus(remaining);
        }
      }

      for (const pay of payments) {
        if (pay.direction === "OUTGOING_PAYABLE" && pay.status === "PENDING") {
          accountsPayable = accountsPayable.plus(
            new Decimal(pay.baseCurrencyAmount.toString())
          );
        }
      }
    }

    const sectorCounts = new Map<string, number>();
    const statusCounts = new Map<string, number>();
    for (const t of transactions) {
      sectorCounts.set(
        t.transactionType,
        (sectorCounts.get(t.transactionType) ?? 0) + 1
      );
      statusCounts.set(
        t.transactionStatus,
        (statusCounts.get(t.transactionStatus) ?? 0) + 1
      );
    }

    const metrics: DashboardMetrics = {
      canViewFinance,
      defaultCurrency: settings?.defaultCurrency ?? "USD",
      businessOverview: {
        totalSuppliers,
        totalBuyers,
        totalClients,
        totalProducts,
        totalHsCodes,
        activeTransactions,
        exportTransactions,
        importTransactions,
        undernameProjects,
        brokerageProjects,
      },
      financialOverview: {
        totalRevenue: totalRevenue.toFixed(2),
        totalExpenses: totalExpenses.toFixed(2),
        grossProfit: grossProfit.toFixed(2),
        netProfit: netProfit.toFixed(2),
        accountsReceivable: accountsReceivable.toFixed(2),
        accountsPayable: accountsPayable.toFixed(2),
        outstandingPayments: accountsReceivable.plus(accountsPayable).toFixed(2),
      },
      monthlyFinancialSeries: Array.from(monthMap.values()).map((m) => ({
        month: m.month,
        revenue: Number(m.revenue.toFixed(2)),
        expenses: Number(m.expenses.toFixed(2)),
        netProfit: Number(m.netProfit.toFixed(2)),
      })),
      exportVsImportSeries: Array.from(sectorCounts.entries()).map(
        ([name, count]) => ({
          name: name.replace(/_/g, " "),
          count,
        })
      ),
      serviceRevenueSeries: [],
      transactionStatusSeries: Array.from(statusCounts.entries()).map(
        ([status, count]) => ({ status, count })
      ),
      supplierPerformance: suppliers
        .filter((s) => s._count.transactions > 0)
        .map((s) => ({
          id: s.id,
          companyName: s.companyName,
          country: s.country,
          transactionCount: s._count.transactions,
        })),
      buyerActivity: buyers
        .filter((b) => b._count.transactions > 0)
        .map((b) => ({
          id: b.id,
          companyName: b.companyName,
          country: b.country,
          transactionCount: b._count.transactions,
        })),
    };

    return <ExecutiveDashboard metrics={metrics} />;
  } catch (err) {
    console.error("Dashboard load error:", err);
    return (
      <ExecutiveDashboard
        metrics={buildEmptyMetrics(canViewFinance)}
        dbWarning="Unable to query PostgreSQL database. Ensure DATABASE_URL is valid and `prisma db push` + `prisma db seed` have been executed against this database."
      />
    );
  }
}
