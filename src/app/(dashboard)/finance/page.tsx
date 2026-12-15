import { redirect } from "next/navigation";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { FinanceClient } from "@/components/finance/finance-client";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const employee = await requireEmployee();
  const canView =
    hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");
  if (!canView) {
    redirect("/dashboard");
  }

  const [payments, expenses, exchangeRates, transactions, invoices, settings] =
    await Promise.all([
      prisma.payment.findMany({
        where: { deletedAt: null },
        include: {
          transaction: { select: { transactionCode: true } },
          invoice: { select: { invoiceNumber: true } },
        },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.expense.findMany({
        where: { deletedAt: null },
        include: { transaction: { select: { transactionCode: true } } },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.exchangeRate.findMany({ orderBy: { effectiveDate: "desc" }, take: 20 }),
      prisma.transaction.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          transactionCode: true,
          transactionType: true,
          revenue: true,
          operationalCost: true,
          grossProfit: true,
          netProfit: true,
          exchangeRate: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoice.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paidAmount: true,
          exchangeRate: true,
          paymentStatus: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.companySetting.findFirst(),
    ]);

  let totalRevenue = new Decimal(0);
  let totalExpenses = new Decimal(0);
  let grossProfit = new Decimal(0);
  let netProfit = new Decimal(0);
  let cashInflow = new Decimal(0);
  let cashOutflow = new Decimal(0);
  let accountsReceivable = new Decimal(0);
  let accountsPayable = new Decimal(0);

  for (const t of transactions) {
    const rate = new Decimal(t.exchangeRate.toString());
    totalRevenue = totalRevenue.plus(new Decimal(t.revenue.toString()).times(rate));
    totalExpenses = totalExpenses.plus(
      new Decimal(t.operationalCost.toString()).times(rate)
    );
    grossProfit = grossProfit.plus(new Decimal(t.grossProfit.toString()).times(rate));
    netProfit = netProfit.plus(new Decimal(t.netProfit.toString()).times(rate));
  }

  for (const e of expenses) {
    if (!e.isThirdPartyDisbursement) {
      const amt = new Decimal(e.baseCurrencyAmount.toString());
      totalExpenses = totalExpenses.plus(amt);
      netProfit = netProfit.minus(amt);
      if (e.paymentStatus !== "PAID") {
        accountsPayable = accountsPayable.plus(amt);
      }
    }
  }

  for (const p of payments) {
    if (p.status !== "CANCELLED") {
      const amt = new Decimal(p.baseCurrencyAmount.toString());
      if (p.direction === "INCOMING_RECEIVABLE") {
        cashInflow = cashInflow.plus(amt);
      } else {
        cashOutflow = cashOutflow.plus(amt);
      }
    }
  }

  for (const inv of invoices) {
    if (inv.paymentStatus !== "CANCELLED") {
      const rate = new Decimal(inv.exchangeRate.toString());
      const open = new Decimal(inv.totalAmount.toString())
        .minus(inv.paidAmount.toString())
        .times(rate);
      if (open.gt(0)) {
        accountsReceivable = accountsReceivable.plus(open);
      }
    }
  }

  return (
    <FinanceClient
      summary={{
        totalRevenue: totalRevenue.toFixed(2),
        totalExpenses: totalExpenses.toFixed(2),
        grossProfit: grossProfit.toFixed(2),
        netProfit: netProfit.toFixed(2),
        cashInflow: cashInflow.toFixed(2),
        cashOutflow: cashOutflow.toFixed(2),
        netCashFlow: cashInflow.minus(cashOutflow).toFixed(2),
        accountsReceivable: accountsReceivable.toFixed(2),
        accountsPayable: accountsPayable.toFixed(2),
      }}
      initialPayments={serializeData(payments)}
      initialExpenses={serializeData(expenses)}
      initialRates={serializeData(exchangeRates)}
      transactions={transactions.map((t) => ({
        id: t.id,
        label: `${t.transactionCode} (${t.transactionType.replace(/_/g, " ")})`,
      }))}
      invoices={invoices.map((i) => ({
        id: i.id,
        label: `${i.invoiceNumber} (${i.paymentStatus})`,
      }))}
      defaultCurrency={settings?.defaultCurrency ?? "USD"}
      canManageFinance={hasPermission(employee, "manage_financial_data")}
    />
  );
}
