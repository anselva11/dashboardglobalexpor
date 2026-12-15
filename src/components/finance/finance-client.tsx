"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet, Plus, CheckCircle2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";

interface PaymentRow {
  id: string;
  paymentCode: string;
  direction: string;
  paymentMethod: string;
  amount: string;
  currency: string;
  baseCurrencyAmount: string;
  paymentDate: string;
  status: string;
  reconciled: boolean;
  isNonTransactionEntry: boolean;
  transaction?: { transactionCode: string } | null;
  invoice?: { invoiceNumber: string } | null;
}

interface ExpenseRow {
  id: string;
  expenseCode: string;
  category: string;
  vendorName: string | null;
  description: string;
  amount: string;
  currency: string;
  baseCurrencyAmount: string;
  expenseDate: string;
  paymentStatus: string;
  isThirdPartyDisbursement: boolean;
  isNonTransactionEntry: boolean;
  transaction?: { transactionCode: string } | null;
}

interface ExchangeRateRow {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  effectiveDate: string;
  source: string | null;
}

export function FinanceClient({
  summary,
  initialPayments,
  initialExpenses,
  initialRates,
  transactions,
  invoices,
  defaultCurrency,
  canManageFinance,
}: {
  summary: {
    totalRevenue: string;
    totalExpenses: string;
    grossProfit: string;
    netProfit: string;
    cashInflow: string;
    cashOutflow: string;
    netCashFlow: string;
    accountsReceivable: string;
    accountsPayable: string;
  };
  initialPayments: PaymentRow[];
  initialExpenses: ExpenseRow[];
  initialRates: ExchangeRateRow[];
  transactions: Array<{ id: string; label: string }>;
  invoices: Array<{ id: string; label: string }>;
  defaultCurrency: string;
  canManageFinance: boolean;
}) {
  const router = useRouter();
  const [payments, setPayments] = useState(initialPayments);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [rates, setRates] = useState(initialRates);
  const [modalKind, setModalKind] = useState<"PAYMENT" | "EXPENSE" | "FX" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [payForm, setPayForm] = useState({
    transactionId: "",
    invoiceId: "",
    direction: "INCOMING_RECEIVABLE",
    paymentMethod: "Wire Transfer",
    referenceNumber: "",
    amount: "0",
    currency: defaultCurrency,
    exchangeRate: "1",
    isNonTransactionEntry: false,
    nonTransactionCategory: "",
    notes: "",
  });

  const [expForm, setExpForm] = useState({
    transactionId: "",
    category: "Freight & Port Charges",
    vendorName: "",
    description: "",
    amount: "0",
    currency: defaultCurrency,
    exchangeRate: "1",
    paymentStatus: "UNPAID",
    isThirdPartyDisbursement: false,
    isNonTransactionEntry: false,
    notes: "",
  });

  const [fxForm, setFxForm] = useState({
    fromCurrency: "USD",
    toCurrency: "IDR",
    rate: "",
    source: "Bank Indonesia JISDOR",
  });

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload =
        modalKind === "PAYMENT"
          ? { kind: "PAYMENT", ...payForm }
          : modalKind === "EXPENSE"
          ? { kind: "EXPENSE", ...expForm }
          : { kind: "EXCHANGE_RATE", ...fxForm };

      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save financial entry.");
        return;
      }
      setModalKind(null);
      const reload = await fetch("/api/finance");
      if (reload.ok) {
        const list = await reload.json();
        setPayments(list.payments);
        setExpenses(list.expenses);
        setRates(list.exchangeRates);
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleReconcile(p: PaymentRow) {
    const res = await fetch("/api/finance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, reconciled: !p.reconciled }),
    });
    if (res.ok) {
      setPayments((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, reconciled: !p.reconciled } : item
        )
      );
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management, Cash Flow & P&L"
        description="Track receivables, payables, multi-currency payments, operational expenses, third-party disbursements, bank reconciliation, and exchange rates."
        actions={
          canManageFinance ? (
            <>
              <Button size="sm" onClick={() => setModalKind("PAYMENT")}>
                <Plus className="h-4 w-4" />
                Record Payment
              </Button>
              <Button size="sm" variant="outline" onClick={() => setModalKind("EXPENSE")}>
                <Plus className="h-4 w-4" />
                Record Expense
              </Button>
              <Button size="sm" variant="outline" onClick={() => setModalKind("FX")}>
                <RefreshCw className="h-4 w-4" />
                Add FX Rate
              </Button>
            </>
          ) : null
        }
      />

      {/* P&L and Cash Flow Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Revenue", val: summary.totalRevenue },
          { label: "Total Expenses", val: summary.totalExpenses },
          { label: "Net Profit (P&L)", val: summary.netProfit },
          { label: "Cash Inflow", val: summary.cashInflow },
          { label: "Cash Outflow", val: summary.cashOutflow },
          { label: "Accounts Receivable", val: summary.accountsReceivable },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <p className="text-[11px] font-medium text-slate-500">{kpi.label}</p>
              <p className="mt-1.5 text-base font-semibold tabular-nums text-[#102B50]">
                {formatCurrency(kpi.val, defaultCurrency)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Payments & Bank Reconciliation */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#102B50]" />
            <CardTitle>Payments &amp; Bank Reconciliation</CardTitle>
          </div>
          <CardDescription>
            Linked to originating transactions/invoices or flagged as non-transaction treasury entries.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No payment records yet. Record incoming client settlements or outgoing supplier payments.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    <th className="px-4 py-3">Payment ID</th>
                    <th className="px-4 py-3">Direction</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono font-medium text-[#102B50]">
                        {p.paymentCode}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.direction === "INCOMING_RECEIVABLE" ? "success" : "warning"
                          }
                        >
                          {p.direction === "INCOMING_RECEIVABLE" ? "Inflow (AR)" : "Outflow (AP)"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {p.invoice?.invoiceNumber ||
                          p.transaction?.transactionCode ||
                          (p.isNonTransactionEntry ? "Non-Transaction" : "—")}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">
                        {formatCurrency(p.amount, p.currency)}
                      </td>
                      <td className="px-4 py-3">{formatDate(p.paymentDate)}</td>
                      <td className="px-4 py-3">
                        {canManageFinance ? (
                          <Button
                            size="sm"
                            variant={p.reconciled ? "secondary" : "outline"}
                            onClick={() => toggleReconcile(p)}
                          >
                            <CheckCircle2
                              className={`h-3.5 w-3.5 ${
                                p.reconciled ? "text-emerald-700" : "text-slate-400"
                              }`}
                            />
                            {p.reconciled ? "Reconciled" : "Reconcile"}
                          </Button>
                        ) : (
                          <Badge variant={p.reconciled ? "success" : "default"}>
                            {p.reconciled ? "Reconciled" : "Unreconciled"}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expenses & Exchange Rates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Operational Expenses &amp; Third-Party Disbursements</CardTitle>
            <CardDescription>
              Third-party disbursements are excluded from company revenue to avoid double-counting.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {expenses.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No expenses recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Category / Description</th>
                      <th className="px-4 py-3">Classification</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((ex) => (
                      <tr key={ex.id}>
                        <td className="px-4 py-3 font-mono">{ex.expenseCode}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{ex.category}</p>
                          <p className="text-[11px] text-slate-500">{ex.description}</p>
                        </td>
                        <td className="px-4 py-3">
                          {ex.isThirdPartyDisbursement ? (
                            <Badge variant="blue">3rd-Party Disb.</Badge>
                          ) : (
                            <Badge variant="default">Company Expense</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatCurrency(ex.amount, ex.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={statusBadgeVariant(ex.paymentStatus)}>
                            {ex.paymentStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Exchange Rate History</CardTitle>
            <CardDescription>Verified multi-currency conversion rates</CardDescription>
          </CardHeader>
          <CardContent>
            {rates.length === 0 ? (
              <p className="text-xs text-slate-500">No exchange rates recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {rates.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2">
                    <div>
                      <p className="font-semibold text-[#102B50]">
                        {r.fromCurrency} / {r.toCurrency}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatDate(r.effectiveDate)} &bull; {r.source || "Manual"}
                      </p>
                    </div>
                    <span className="font-mono font-medium tabular-nums">
                      {Number(r.rate).toLocaleString("en-US", {
                        maximumFractionDigits: 4,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Modal for Payment / Expense / FX */}
      <Dialog open={Boolean(modalKind)} onOpenChange={(o) => !o && setModalKind(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {modalKind === "PAYMENT"
                ? "Record Payment Entry"
                : modalKind === "EXPENSE"
                ? "Record Expense Entry"
                : "Record Exchange Rate"}
            </DialogTitle>
            <DialogDescription>
              Financial entries link to an originating transaction or explicit non-transaction category.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={submitForm} className="space-y-3">
            {modalKind === "PAYMENT" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Direction</Label>
                    <Select
                      value={payForm.direction}
                      onChange={(e) =>
                        setPayForm({ ...payForm, direction: e.target.value })
                      }
                    >
                      <option value="INCOMING_RECEIVABLE">Incoming (Receivable)</option>
                      <option value="OUTGOING_PAYABLE">Outgoing (Payable)</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Method *</Label>
                    <Input
                      required
                      value={payForm.paymentMethod}
                      onChange={(e) =>
                        setPayForm({ ...payForm, paymentMethod: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Invoice Link</Label>
                    <Select
                      value={payForm.invoiceId}
                      onChange={(e) =>
                        setPayForm({ ...payForm, invoiceId: e.target.value })
                      }
                    >
                      <option value="">-- Optional --</option>
                      {invoices.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Transaction Link</Label>
                    <Select
                      value={payForm.transactionId}
                      onChange={(e) =>
                        setPayForm({ ...payForm, transactionId: e.target.value })
                      }
                    >
                      <option value="">-- Optional --</option>
                      {transactions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label>Amount *</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={payForm.amount}
                      onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Currency</Label>
                    <Input
                      maxLength={3}
                      value={payForm.currency}
                      onChange={(e) =>
                        setPayForm({ ...payForm, currency: e.target.value.toUpperCase() })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>FX Rate</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0.000001"
                      value={payForm.exchangeRate}
                      onChange={(e) =>
                        setPayForm({ ...payForm, exchangeRate: e.target.value })
                      }
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={payForm.isNonTransactionEntry}
                    onChange={(e) =>
                      setPayForm({ ...payForm, isNonTransactionEntry: e.target.checked })
                    }
                  />
                  Explicit Non-Transaction Treasury Entry
                </label>
              </>
            )}

            {modalKind === "EXPENSE" && (
              <>
                <div className="space-y-1">
                  <Label>Originating Transaction</Label>
                  <Select
                    value={expForm.transactionId}
                    onChange={(e) =>
                      setExpForm({ ...expForm, transactionId: e.target.value })
                    }
                  >
                    <option value="">-- Select Transaction (or check non-transaction) --</option>
                    {transactions.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Category *</Label>
                    <Input
                      required
                      value={expForm.category}
                      onChange={(e) =>
                        setExpForm({ ...expForm, category: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Vendor</Label>
                    <Input
                      value={expForm.vendorName}
                      onChange={(e) =>
                        setExpForm({ ...expForm, vendorName: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Description *</Label>
                  <Input
                    required
                    value={expForm.description}
                    onChange={(e) =>
                      setExpForm({ ...expForm, description: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <Label>Amount *</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={expForm.amount}
                      onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Currency</Label>
                    <Input
                      maxLength={3}
                      value={expForm.currency}
                      onChange={(e) =>
                        setExpForm({ ...expForm, currency: e.target.value.toUpperCase() })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>FX Rate</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0.000001"
                      value={expForm.exchangeRate}
                      onChange={(e) =>
                        setExpForm({ ...expForm, exchangeRate: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 text-xs">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={expForm.isThirdPartyDisbursement}
                      onChange={(e) =>
                        setExpForm({
                          ...expForm,
                          isThirdPartyDisbursement: e.target.checked,
                        })
                      }
                    />
                    Third-Party Pass-Through Disbursement
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={expForm.isNonTransactionEntry}
                      onChange={(e) =>
                        setExpForm({
                          ...expForm,
                          isNonTransactionEntry: e.target.checked,
                        })
                      }
                    />
                    Non-Transaction Company Overhead Entry
                  </label>
                </div>
              </>
            )}

            {modalKind === "FX" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>From Currency *</Label>
                    <Input
                      maxLength={3}
                      required
                      value={fxForm.fromCurrency}
                      onChange={(e) =>
                        setFxForm({
                          ...fxForm,
                          fromCurrency: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>To Currency *</Label>
                    <Input
                      maxLength={3}
                      required
                      value={fxForm.toCurrency}
                      onChange={(e) =>
                        setFxForm({
                          ...fxForm,
                          toCurrency: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Exchange Rate *</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0.000001"
                      required
                      value={fxForm.rate}
                      onChange={(e) => setFxForm({ ...fxForm, rate: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Source Reference</Label>
                    <Input
                      value={fxForm.source}
                      onChange={(e) => setFxForm({ ...fxForm, source: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalKind(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
