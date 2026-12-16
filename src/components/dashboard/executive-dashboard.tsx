"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Factory,
  Globe,
  Building2,
  Package,
  FileSpreadsheet,
  Briefcase,
  ArrowUpRight,
  ArrowDownLeft,
  FileCheck2,
  Handshake,
  TrendingUp,
  Wallet,
  CreditCard,
  AlertCircle,
  Plus,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { formatCurrency, formatNumber } from "@/lib/utils";

export interface DashboardMetrics {
  canViewFinance: boolean;
  defaultCurrency: string;
  businessOverview: {
    totalSuppliers: number;
    totalBuyers: number;
    totalClients: number;
    totalProducts: number;
    totalHsCodes: number;
    activeTransactions: number;
    exportTransactions: number;
    importTransactions: number;
    undernameProjects: number;
    brokerageProjects: number;
  };
  financialOverview: {
    totalRevenue: string;
    totalExpenses: string;
    grossProfit: string;
    netProfit: string;
    accountsReceivable: string;
    accountsPayable: string;
    outstandingPayments: string;
  };
  monthlyFinancialSeries: Array<{
    month: string;
    revenue: number;
    expenses: number;
    netProfit: number;
  }>;
  exportVsImportSeries: Array<{ name: string; count: number }>;
  serviceRevenueSeries: Array<{ name: string; revenue: number }>;
  transactionStatusSeries: Array<{ status: string; count: number }>;
  supplierPerformance: Array<{
    id: string;
    companyName: string;
    country: string;
    transactionCount: number;
  }>;
  buyerActivity: Array<{
    id: string;
    companyName: string;
    country: string;
    transactionCount: number;
  }>;
}

const CHART_COLORS = ["#102B50", "#2874C7", "#0F766E", "#475569", "#B45309"];

export function ExecutiveDashboard({
  metrics,
  dbWarning,
}: {
  metrics: DashboardMetrics;
  dbWarning?: string | null;
}) {
  const { businessOverview: biz, financialOverview: fin, defaultCurrency } = metrics;

  const businessCards = [
    { label: "Total Suppliers", value: biz.totalSuppliers, icon: Factory, href: "/suppliers" },
    { label: "Total Buyers", value: biz.totalBuyers, icon: Globe, href: "/buyers" },
    { label: "Total Clients", value: biz.totalClients, icon: Building2, href: "/clients" },
    { label: "Total Products", value: biz.totalProducts, icon: Package, href: "/products" },
    { label: "Total HS Codes", value: biz.totalHsCodes, icon: FileSpreadsheet, href: "/hs-codes" },
    { label: "Active Transactions", value: biz.activeTransactions, icon: Briefcase, href: "/transactions" },
    { label: "Export Transactions", value: biz.exportTransactions, icon: ArrowUpRight, href: "/trading" },
    { label: "Import Transactions", value: biz.importTransactions, icon: ArrowDownLeft, href: "/trading" },
    { label: "Undername Projects", value: biz.undernameProjects, icon: FileCheck2, href: "/undername" },
    { label: "Brokerage Projects", value: biz.brokerageProjects, icon: Handshake, href: "/brokerage" },
  ];

  const financialCards = [
    { label: "Total Revenue", value: fin.totalRevenue, icon: TrendingUp },
    { label: "Total Expenses", value: fin.totalExpenses, icon: CreditCard },
    { label: "Gross Profit", value: fin.grossProfit, icon: Wallet },
    { label: "Net Profit", value: fin.netProfit, icon: Wallet },
    { label: "Accounts Receivable", value: fin.accountsReceivable, icon: ArrowDownLeft },
    { label: "Accounts Payable", value: fin.accountsPayable, icon: ArrowUpRight },
    { label: "Outstanding Payments", value: fin.outstandingPayments, icon: AlertCircle },
  ];

  const hasAnyTransactions =
    biz.activeTransactions > 0 ||
    biz.exportTransactions > 0 ||
    biz.importTransactions > 0 ||
    metrics.monthlyFinancialSeries.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Dashboard"
        description="Real-time operational and financial overview calculated strictly from verified database records."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/suppliers">
                <Plus className="h-3.5 w-3.5" />
                Add Supplier
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/buyers">
                <Plus className="h-3.5 w-3.5" />
                Add Buyer
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/transactions">
                <Plus className="h-3.5 w-3.5" />
                New Transaction
              </Link>
            </Button>
          </>
        }
      />

      {dbWarning && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Database Connection Required</p>
            <p className="mt-0.5 leading-relaxed">{dbWarning}</p>
          </div>
        </div>
      )}

      {/* Business Overview KPIs */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Business Overview
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {businessCards.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.02 }}
              >
                <Link href={item.href}>
                  <Card className="transition-colors hover:border-[#2874C7]/50">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          {item.label}
                        </span>
                        <Icon className="h-4 w-4 text-[#2874C7]" />
                      </div>
                      <p className="mt-2 text-2xl font-semibold tabular-nums text-[#102B50]">
                        {formatNumber(item.value, 0)}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Financial Overview KPIs */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Financial Overview ({defaultCurrency})
          </h2>
          {!metrics.canViewFinance && (
            <span className="text-[11px] text-amber-700 font-medium">
              Restricted — Finance, Director, or Super Administrator access required
            </span>
          )}
        </div>

        {metrics.canViewFinance ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {financialCards.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500">
                        {item.label}
                      </span>
                      <Icon className="h-3.5 w-3.5 text-[#102B50]" />
                    </div>
                    <p className="mt-2 text-base font-semibold tabular-nums text-[#102B50]">
                      {formatCurrency(item.value, defaultCurrency)}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-5 text-xs text-slate-500">
              Sensitive revenue, profit &amp; loss, accounts receivable, and accounts
              payable metrics are restricted to authorized Finance and Executive roles.
            </CardContent>
          </Card>
        )}
      </section>

      {/* Analytics & Performance Charts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Monthly Revenue & Expenses / P&L */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue, Expenses &amp; Net Profit</CardTitle>
            <CardDescription>
              Aggregated from verified transactions, invoices, and approved expenses
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!metrics.canViewFinance ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-500">
                Financial analytics require Finance, Director, or Super Admin permission.
              </div>
            ) : metrics.monthlyFinancialSeries.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center text-center">
                <BarChart3 className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-medium text-slate-700">
                  No Financial Records Yet
                </p>
                <p className="mt-1 max-w-xs text-[11px] text-slate-500">
                  Monthly Revenue, Expenses, and P&amp;L charts will populate once
                  transactions, invoices, or expenses are entered.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-3">
                  <Link href="/transactions">Create First Transaction</Link>
                </Button>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.monthlyFinancialSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#102B50" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#94A3B8" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="netProfit" name="Net Profit" fill="#2874C7" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Export vs Import & Service Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Export vs Import &amp; Service Breakdown</CardTitle>
            <CardDescription>
              Actual transaction volume across company trade sectors
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!hasAnyTransactions && metrics.exportVsImportSeries.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center text-center">
                <BarChart3 className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-medium text-slate-700">
                  No Operational Transactions Recorded
                </p>
                <p className="mt-1 max-w-xs text-[11px] text-slate-500">
                  Start by registering verified Suppliers, Buyers, HS Codes, and Trading or
                  Undername transactions.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/trading">Open Trading</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/undername">Open Undername</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.exportVsImportSeries}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {metrics.exportVsImportSeries.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Supplier Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Supplier Performance</CardTitle>
            <CardDescription>Active suppliers ranked by linked transactions</CardDescription>
          </CardHeader>
          <CardContent>
            {metrics.supplierPerformance.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No supplier transaction activity yet.{" "}
                <Link href="/suppliers" className="text-[#2874C7] hover:underline">
                  Manage Suppliers
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {metrics.supplierPerformance.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{s.companyName}</p>
                      <p className="text-[11px] text-slate-500">{s.country}</p>
                    </div>
                    <span className="font-semibold tabular-nums text-[#102B50]">
                      {s.transactionCount} txn(s)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Buyer Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Buyer Activity</CardTitle>
            <CardDescription>International buyers ranked by linked transactions</CardDescription>
          </CardHeader>
          <CardContent>
            {metrics.buyerActivity.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No buyer transaction activity yet.{" "}
                <Link href="/buyers" className="text-[#2874C7] hover:underline">
                  Manage Buyers
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {metrics.buyerActivity.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium text-slate-800">{b.companyName}</p>
                      <p className="text-[11px] text-slate-500">{b.country}</p>
                    </div>
                    <span className="font-semibold tabular-nums text-[#102B50]">
                      {b.transactionCount} txn(s)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
