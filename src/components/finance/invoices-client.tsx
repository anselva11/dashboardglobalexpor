"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Receipt, Plus, Download, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ConfirmDialog,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";
import { downloadDocumentPdf } from "@/lib/export";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  currency: string;
  subtotal: string;
  taxRate: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  issueDate: string;
  dueDate: string;
  paymentStatus: string;
  bankDetailsSnapshot: string | null;
  notes: string | null;
  client: { id: string; companyName: string; businessAddress: string | null };
  transaction?: { id: string; transactionCode: string } | null;
  items: Array<{
    description: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    lineTotal: string;
  }>;
}

export function InvoicesClient({
  initialInvoices,
  clients,
  transactions,
  companySettings,
  canManageFinance,
  canExport,
}: {
  initialInvoices: InvoiceRow[];
  clients: Array<{ id: string; label: string }>;
  transactions: Array<{ id: string; label: string }>;
  companySettings: {
    companyName: string;
    address: string | null;
    npwp: string | null;
    bankDetails: string | null;
    defaultTaxRate: string;
  };
  canManageFinance: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialInvoices);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<InvoiceRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    clientId: "",
    transactionId: "",
    currency: "USD",
    exchangeRate: "1",
    taxRate: companySettings.defaultTaxRate || "11",
    dueDate: "",
    bankDetailsSnapshot: companySettings.bankDetails || "",
    notes: "",
  });

  const [items, setItems] = useState([
    { description: "", quantity: "1", unit: "Unit", unitPrice: "0" },
  ]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, items }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to issue invoice.");
        return;
      }
      setRows((prev) => [json.invoice, ...prev]);
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/invoices?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<InvoiceRow>[] = [
    { key: "invoiceNumber", header: "Invoice #" },
    {
      key: "client",
      header: "Client & Reference",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.client.companyName}</p>
          <p className="text-[11px] text-slate-500">
            Txn: {r.transaction?.transactionCode || "Standalone"}
          </p>
        </div>
      ),
    },
    {
      key: "totalAmount",
      header: "Total / Paid",
      align: "right",
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-semibold text-[#102B50]">
            {formatCurrency(r.totalAmount, r.currency)}
          </p>
          <p className="text-[11px] text-emerald-700">
            Paid: {formatCurrency(r.paidAmount, r.currency)}
          </p>
        </div>
      ),
    },
    { key: "dueDate", header: "Due Date", render: (r) => formatDate(r.dueDate) },
    {
      key: "paymentStatus",
      header: "Payment Status",
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.paymentStatus)}>{r.paymentStatus}</Badge>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            title="Download Invoice PDF"
            onClick={() =>
              downloadDocumentPdf({
                filename: r.invoiceNumber,
                companyName: companySettings.companyName,
                companyAddress: companySettings.address,
                companyTaxInfo: companySettings.npwp ? `NPWP: ${companySettings.npwp}` : null,
                documentType: "INVOICE",
                documentNumber: r.invoiceNumber,
                issueDate: formatDate(r.issueDate),
                dueOrValidDate: formatDate(r.dueDate),
                clientName: r.client.companyName,
                clientAddress: r.client.businessAddress,
                currency: r.currency,
                items: r.items,
                subtotal: r.subtotal,
                taxRate: r.taxRate,
                taxAmount: r.taxAmount,
                totalAmount: r.totalAmount,
                bankDetails: r.bankDetailsSnapshot,
                notes: r.notes,
              })
            }
          >
            <Download className="h-3.5 w-3.5 text-[#2874C7]" />
          </Button>
          {canManageFinance && (
            <Button size="icon" variant="ghost" onClick={() => setDeleting(r)}>
              <Trash2 className="h-3.5 w-3.5 text-red-700" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoice Management"
        description="Issue official corporate invoices linked to transactions, track partial/full payment status, and export branded PDFs."
        actions={
          canManageFinance ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              Issue Invoice
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search invoice number, client, transaction..."
        exportFilename="gei-invoices"
        exportTitle="PT Global Expor Indonesia — Invoices"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={Receipt}
            title="No Invoices Issued"
            description="Your Invoice ledger is empty. Issue an invoice linked to a verified client and transaction."
            actionLabel={canManageFinance ? "Issue First Invoice" : undefined}
            onAction={canManageFinance ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Issue Official Invoice</DialogTitle>
            <DialogDescription>
              Payment reconciliation automatically updates invoice balances when payments are recorded.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Client *</Label>
                <Select
                  required
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                >
                  <option value="">-- Select Client --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Originating Transaction</Label>
                <Select
                  value={form.transactionId}
                  onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                >
                  <option value="">-- Optional Transaction Link --</option>
                  {transactions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Currency</Label>
                  <Input
                    maxLength={3}
                    value={form.currency}
                    onChange={(e) =>
                      setForm({ ...form, currency: e.target.value.toUpperCase() })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>FX Rate</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0.000001"
                    value={form.exchangeRate}
                    onChange={(e) => setForm({ ...form, exchangeRate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tax (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxRate}
                    onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Due Date *</Label>
                <Input
                  type="date"
                  required
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2 rounded border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <Label className="font-semibold text-[#102B50]">Invoice Items</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setItems([
                      ...items,
                      { description: "", quantity: "1", unit: "Unit", unitPrice: "0" },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Line
                </Button>
              </div>
              {items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-5"
                    placeholder="Service / Product description"
                    required
                    value={item.description}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].description = e.target.value;
                      setItems(next);
                    }}
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    step="any"
                    min="0.0001"
                    required
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].quantity = e.target.value;
                      setItems(next);
                    }}
                  />
                  <Input
                    className="col-span-2"
                    placeholder="Unit"
                    required
                    value={item.unit}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].unit = e.target.value;
                      setItems(next);
                    }}
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={item.unitPrice}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].unitPrice = e.target.value;
                      setItems(next);
                    }}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="col-span-1"
                    disabled={items.length <= 1}
                    onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-700" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <Label>Bank Remittance Details Snapshot</Label>
              <Textarea
                value={form.bankDetailsSnapshot}
                onChange={(e) =>
                  setForm({ ...form, bankDetailsSnapshot: e.target.value })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Issuing..." : "Issue Invoice"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Invoice"
        description={`Archive invoice ${deleting?.invoiceNumber}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
