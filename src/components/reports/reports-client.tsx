"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Download, FileSpreadsheet, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { downloadCsv, downloadExcel, downloadTablePdf } from "@/lib/export";
import { formatCurrency, formatNumber } from "@/lib/utils";

interface ReportTransaction {
  id: string;
  transactionCode: string;
  transactionDate: string;
  transactionType: string;
  currency: string;
  exchangeRate: string;
  revenue: string;
  operationalCost: string;
  grossProfit: string;
  netProfit: string;
  transactionStatus: string;
  paymentStatus: string;
  supplierName: string | null;
  buyerName: string | null;
  productName: string | null;
}

export function ReportsClient({
  transactions,
  defaultCurrency,
  canViewFinance,
  canExport,
}: {
  transactions: ReportTransaction[];
  defaultCurrency: string;
  canViewFinance: boolean;
  canExport: boolean;
}) {
  const [periodMode, setPeriodMode] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reportType, setReportType] = useState("TRANSACTION_PERFORMANCE");

  const filteredTxns = useMemo(() => {
    const now = new Date();
    return transactions.filter((t) => {
      const d = new Date(t.transactionDate);
      if (periodMode === "MONTHLY") {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (periodMode === "ANNUAL") {
        return d.getFullYear() === now.getFullYear();
      }
      if (periodMode === "CUSTOM") {
        if (startDate && d < new Date(startDate)) return false;
        if (endDate && d > new Date(`${endDate}T23:59:59`)) return false;
      }
      return true;
    });
  }, [transactions, periodMode, startDate, endDate]);

  const reportRows = useMemo(() => {
    if (reportType === "SECTOR_REVENUE") {
      const map = new Map<
        string,
        { sector: string; count: number; revenue: number; grossProfit: number; netProfit: number }
      >();
      for (const t of filteredTxns) {
        const key = t.transactionType.replace(/_/g, " ");
        const cur = map.get(key) ?? {
          sector: key,
          count: 0,
          revenue: 0,
          grossProfit: 0,
          netProfit: 0,
        };
        const fx = Number(t.exchangeRate || 1);
        cur.count += 1;
        cur.revenue += Number(t.revenue) * fx;
        cur.grossProfit += Number(t.grossProfit) * fx;
        cur.netProfit += Number(t.netProfit) * fx;
        map.set(key, cur);
      }
      return Array.from(map.values()).map((r) => ({
        id: r.sector,
        col1: r.sector,
        col2: formatNumber(r.count, 0),
        col3: canViewFinance ? formatCurrency(r.revenue, defaultCurrency) : "Restricted",
        col4: canViewFinance ? formatCurrency(r.grossProfit, defaultCurrency) : "Restricted",
        col5: canViewFinance ? formatCurrency(r.netProfit, defaultCurrency) : "Restricted",
      }));
    }

    if (reportType === "SUPPLIER_PERFORMANCE") {
      const map = new Map<string, { name: string; count: number; revenue: number }>();
      for (const t of filteredTxns) {
        const name = t.supplierName || "Unassigned Supplier";
        const cur = map.get(name) ?? { name, count: 0, revenue: 0 };
        cur.count += 1;
        cur.revenue += Number(t.revenue) * Number(t.exchangeRate || 1);
        map.set(name, cur);
      }
      return Array.from(map.values()).map((r) => ({
        id: r.name,
        col1: r.name,
        col2: formatNumber(r.count, 0),
        col3: canViewFinance ? formatCurrency(r.revenue, defaultCurrency) : "Restricted",
        col4: "—",
        col5: "Active",
      }));
    }

    if (reportType === "BUYER_ACTIVITY") {
      const map = new Map<string, { name: string; count: number; revenue: number }>();
      for (const t of filteredTxns) {
        const name = t.buyerName || "Unassigned Buyer";
        const cur = map.get(name) ?? { name, count: 0, revenue: 0 };
        cur.count += 1;
        cur.revenue += Number(t.revenue) * Number(t.exchangeRate || 1);
        map.set(name, cur);
      }
      return Array.from(map.values()).map((r) => ({
        id: r.name,
        col1: r.name,
        col2: formatNumber(r.count, 0),
        col3: canViewFinance ? formatCurrency(r.revenue, defaultCurrency) : "Restricted",
        col4: "—",
        col5: "Active",
      }));
    }

    return filteredTxns.map((t) => ({
      id: t.id,
      col1: `${t.transactionCode} (${t.transactionType.replace(/_/g, " ")})`,
      col2: t.productName || t.supplierName || t.buyerName || "—",
      col3: canViewFinance ? formatCurrency(t.revenue, t.currency) : "Restricted",
      col4: canViewFinance ? formatCurrency(t.netProfit, t.currency) : "Restricted",
      col5: `${t.transactionStatus} / ${t.paymentStatus}`,
    }));
  }, [filteredTxns, reportType, canViewFinance, defaultCurrency]);

  const exportColumns =
    reportType === "SECTOR_REVENUE"
      ? [
          { header: "Business Sector", key: "col1" },
          { header: "Transactions", key: "col2" },
          { header: "Total Revenue", key: "col3" },
          { header: "Gross Profit", key: "col4" },
          { header: "Net Profit", key: "col5" },
        ]
      : [
          { header: "Entity / Reference", key: "col1" },
          { header: "Count / Product", key: "col2" },
          { header: "Revenue", key: "col3" },
          { header: "Net Profit", key: "col4" },
          { header: "Status", key: "col5" },
        ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Reports & Analytics"
        description="Filter actual operational and financial performance by period and export to Excel, CSV, or PDF."
        actions={
          canExport && reportRows.length > 0 ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadExcel(
                    `gei-report-${reportType.toLowerCase()}`,
                    "Management Report",
                    exportColumns,
                    reportRows
                  )
                }
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Excel
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    `gei-report-${reportType.toLowerCase()}`,
                    exportColumns,
                    reportRows
                  )
                }
              >
                <Download className="h-3.5 w-3.5 text-[#2874C7]" />
                CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadTablePdf({
                    filename: `gei-report-${reportType.toLowerCase()}`,
                    title: `Management Report: ${reportType.replace(/_/g, " ")}`,
                    subtitle: `Period: ${periodMode} • Records: ${reportRows.length}`,
                    columns: exportColumns,
                    rows: reportRows,
                  })
                }
              >
                <FileText className="h-3.5 w-3.5 text-red-700" />
                PDF
              </Button>
            </>
          ) : null
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Report Filters</CardTitle>
          <CardDescription>
            All figures derive strictly from committed PostgreSQL records.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <Label>Report Dimension</Label>
            <Select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="TRANSACTION_PERFORMANCE">Transaction Performance</option>
              <option value="SECTOR_REVENUE">
                Sector Revenue (Export / Import / Undername / Brokerage / Sourcing)
              </option>
              <option value="SUPPLIER_PERFORMANCE">Supplier Performance</option>
              <option value="BUYER_ACTIVITY">Buyer Activity</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Reporting Period</Label>
            <Select
              value={periodMode}
              onChange={(e) => setPeriodMode(e.target.value)}
            >
              <option value="ALL">All Time</option>
              <option value="MONTHLY">Current Month</option>
              <option value="ANNUAL">Current Year</option>
              <option value="CUSTOM">Custom Period</option>
            </Select>
          </div>
          {periodMode === "CUSTOM" && (
            <>
              <div className="space-y-1">
                <Label>From Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>To Date</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[#102B50]" />
            <CardTitle>{reportType.replace(/_/g, " ")}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {reportRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No records available for the selected reporting period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                    {exportColumns.map((col) => (
                      <th key={col.key} className="px-4 py-3">
                        {col.header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{row.col1}</td>
                      <td className="px-4 py-3">{row.col2}</td>
                      <td className="px-4 py-3 tabular-nums">{row.col3}</td>
                      <td className="px-4 py-3 tabular-nums">{row.col4}</td>
                      <td className="px-4 py-3">{row.col5}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
