"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus, CheckCircle2, ArrowRightCircle, Download, Trash2 } from "lucide-react";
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

interface QuotationRow {
  id: string;
  quotationNumber: string;
  serviceCategory: string;
  title: string;
  currency: string;
  subtotal: string;
  additionalCosts: string;
  discountAmount: string;
  taxRate: string;
  taxAmount: string;
  totalAmount: string;
  paymentTerms: string | null;
  validUntil: string | null;
  approvalStatus: string;
  notes: string | null;
  createdAt: string;
  client: { id: string; companyName: string; businessAddress: string | null };
  convertedTransaction?: { id: string; transactionCode: string } | null;
  items: Array<{
    description: string;
    quantity: string;
    unit: string;
    unitPrice: string;
    lineTotal: string;
  }>;
}

export function QuotationsClient({
  initialQuotations,
  clients,
  companySettings,
  canCreate,
  canApprove,
  canDelete,
  canExport,
}: {
  initialQuotations: QuotationRow[];
  clients: Array<{ id: string; label: string }>;
  companySettings: {
    companyName: string;
    address: string | null;
    npwp: string | null;
    defaultTaxRate: string;
  };
  canCreate: boolean;
  canApprove: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialQuotations);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<QuotationRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    clientId: "",
    serviceCategory: "Undername Export",
    title: "",
    currency: "USD",
    exchangeRate: "1",
    additionalCosts: "0",
    discountAmount: "0",
    taxRate: companySettings.defaultTaxRate || "11",
    paymentTerms: "",
    validUntil: "",
    notes: "",
  });

  const [items, setItems] = useState([
    { description: "", quantity: "1", unit: "Shipment", unitPrice: "0", itemCategory: "SERVICE_FEE" },
  ]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, items }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create quotation.");
        return;
      }
      setRows((prev) => [json.quotation, ...prev]);
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAction(id: string, action: "APPROVE" | "CONVERT_TO_TRANSACTION") {
    const res = await fetch("/api/quotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) {
      const reload = await fetch("/api/quotations");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.quotations);
      }
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/quotations?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<QuotationRow>[] = [
    { key: "quotationNumber", header: "Quotation #" },
    {
      key: "title",
      header: "Client & Service",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.client.companyName}</p>
          <p className="text-[11px] text-slate-500">
            {r.title} &bull; {r.serviceCategory}
          </p>
        </div>
      ),
    },
    {
      key: "totalAmount",
      header: "Total Amount",
      align: "right",
      render: (r) => (
        <span className="font-semibold text-[#102B50]">
          {formatCurrency(r.totalAmount, r.currency)}
        </span>
      ),
    },
    {
      key: "validUntil",
      header: "Valid Until",
      render: (r) => formatDate(r.validUntil),
    },
    {
      key: "approvalStatus",
      header: "Approval / Txn",
      render: (r) => (
        <div className="space-y-1">
          <Badge variant={statusBadgeVariant(r.approvalStatus)}>
            {r.approvalStatus.replace(/_/g, " ")}
          </Badge>
          {r.convertedTransaction && (
            <p className="font-mono text-[10px] text-[#2874C7]">
              &rarr; {r.convertedTransaction.transactionCode}
            </p>
          )}
        </div>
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
            title="Download Official PDF"
            onClick={() =>
              downloadDocumentPdf({
                filename: r.quotationNumber,
                companyName: companySettings.companyName,
                companyAddress: companySettings.address,
                companyTaxInfo: companySettings.npwp ? `NPWP: ${companySettings.npwp}` : null,
                documentType: "QUOTATION",
                documentNumber: r.quotationNumber,
                issueDate: formatDate(r.createdAt),
                dueOrValidDate: formatDate(r.validUntil),
                clientName: r.client.companyName,
                clientAddress: r.client.businessAddress,
                currency: r.currency,
                items: r.items,
                subtotal: r.subtotal,
                additionalCosts: r.additionalCosts,
                discountAmount: r.discountAmount,
                taxRate: r.taxRate,
                taxAmount: r.taxAmount,
                totalAmount: r.totalAmount,
                paymentTerms: r.paymentTerms,
                notes: r.notes,
              })
            }
          >
            <Download className="h-3.5 w-3.5 text-[#2874C7]" />
          </Button>
          {canApprove && r.approvalStatus === "PENDING_APPROVAL" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleAction(r.id, "APPROVE")}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              Approve
            </Button>
          )}
          {r.approvalStatus === "APPROVED" && !r.convertedTransaction && (
            <Button
              size="sm"
              variant="accent"
              onClick={() => handleAction(r.id, "CONVERT_TO_TRANSACTION")}
            >
              <ArrowRightCircle className="h-3.5 w-3.5" />
              Convert to Txn
            </Button>
          )}
          {canDelete && (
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
        title="Quotation Management"
        description="Generate itemized commercial quotations, export branded PDFs, approve proposals, and convert approved quotes into Transactions."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Quotation
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search quotation number, client, title..."
        exportFilename="gei-quotations"
        exportTitle="PT Global Expor Indonesia — Quotations"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={FileText}
            title="No Quotations Issued"
            description="Your Quotation ledger is empty. Create a formal quotation for a client with itemized fees and tax configuration."
            actionLabel={canCreate ? "Create First Quotation" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create Commercial Quotation</DialogTitle>
            <DialogDescription>
              Branded with PT Global Expor Indonesia company header upon PDF generation.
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
                <Label>Service Category *</Label>
                <Input
                  required
                  value={form.serviceCategory}
                  onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Quotation Title *</Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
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
                  <Label>Add. Costs</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.additionalCosts}
                    onChange={(e) =>
                      setForm({ ...form, additionalCosts: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Discount</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.discountAmount}
                    onChange={(e) =>
                      setForm({ ...form, discountAmount: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxRate}
                    onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Valid Until</Label>
                  <Input
                    type="date"
                    value={form.validUntil}
                    onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <Label className="font-semibold text-[#102B50]">Itemized Fees</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setItems([
                      ...items,
                      {
                        description: "",
                        quantity: "1",
                        unit: "Unit",
                        unitPrice: "0",
                        itemCategory: "SERVICE_FEE",
                      },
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
                    placeholder="Item description"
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
              <Label>Payment Terms &amp; Notes</Label>
              <Textarea
                value={form.paymentTerms}
                onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating..." : "Create Quotation"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Quotation"
        description={`Archive quotation ${deleting?.quotationNumber}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
