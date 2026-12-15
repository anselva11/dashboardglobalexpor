"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { SearchCheck, Plus, Trash2 } from "lucide-react";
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
import { formatCurrency, formatNumber } from "@/lib/utils";

interface SourcingRow {
  id: string;
  sourcingCode: string;
  requestedQuantity: string;
  targetPrice: string | null;
  quotedPrice: string | null;
  moq: string | null;
  currency: string;
  inspectionRequired: boolean;
  inspectionStatus: string | null;
  sourcingFeeAmount: string;
  sourcingStatus: string;
  buyer?: { companyName: string } | null;
  supplier?: { companyName: string } | null;
  product?: { name: string } | null;
}

interface LookupOption {
  id: string;
  label: string;
}

const EMPTY_FORM = {
  buyerId: "",
  supplierId: "",
  productId: "",
  hsCodeId: "",
  requestedQuantity: "1",
  targetPrice: "0",
  quotedPrice: "0",
  moq: "0",
  currency: "USD",
  specificationsSummary: "",
  inspectionRequired: false,
  inspectionStatus: "NOT_SCHEDULED",
  inspectionNotes: "",
  sourcingFeeType: "Fixed Sourcing Fee",
  sourcingFeeAmount: "0",
  sourcingStatus: "SEARCHING",
  notes: "",
};

export function SourcingClient({
  initialProjects,
  suppliers,
  buyers,
  products,
  hsCodes,
  canCreate,
  canDelete,
  canExport,
}: {
  initialProjects: SourcingRow[];
  suppliers: LookupOption[];
  buyers: LookupOption[];
  products: LookupOption[];
  hsCodes: LookupOption[];
  canCreate: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialProjects);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<SourcingRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/sourcing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save sourcing project.");
        return;
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      const reload = await fetch("/api/sourcing");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.projects);
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/sourcing?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<SourcingRow>[] = [
    { key: "sourcingCode", header: "Sourcing ID" },
    {
      key: "buyer",
      header: "Buyer Request",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.buyer?.companyName || "—"}</p>
          <p className="text-[11px] text-slate-500">
            Product: {r.product?.name || "—"} &bull; Qty: {formatNumber(r.requestedQuantity, 2)}
          </p>
        </div>
      ),
    },
    {
      key: "supplier",
      header: "Candidate Supplier",
      render: (r) => r.supplier?.companyName || "Searching",
    },
    {
      key: "targetPrice",
      header: "Target vs Quoted",
      align: "right",
      render: (r) => (
        <div className="tabular-nums text-[11px]">
          <p>Target: {r.targetPrice ? formatCurrency(r.targetPrice, r.currency) : "—"}</p>
          <p className="text-[#102B50] font-medium">
            Quoted: {r.quotedPrice ? formatCurrency(r.quotedPrice, r.currency) : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "sourcingFeeAmount",
      header: "Sourcing Fee",
      align: "right",
      render: (r) => formatCurrency(r.sourcingFeeAmount, r.currency),
    },
    {
      key: "sourcingStatus",
      header: "Status",
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.sourcingStatus)}>
          {r.sourcingStatus}
        </Badge>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        canDelete ? (
          <Button size="icon" variant="ghost" onClick={() => setDeleting(r)}>
            <Trash2 className="h-3.5 w-3.5 text-red-700" />
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="International Product Sourcing"
        description="Coordinate buyer sourcing requests, supplier quotes, MOQ/spec comparison, pre-shipment quality inspection, and sourcing fees."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Sourcing Request
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search sourcing code, buyer, supplier, product..."
        exportFilename="gei-sourcing"
        exportTitle="PT Global Expor Indonesia — Sourcing Projects"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={SearchCheck}
            title="No Sourcing Projects Recorded"
            description="Your Sourcing ledger is empty. Create a buyer sourcing project linked to verified suppliers and product specifications."
            actionLabel={canCreate ? "Create Sourcing Request" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>New International Sourcing Project</DialogTitle>
            <DialogDescription>
              Connects buyer demand with candidate suppliers, inspection workflow, and transaction tracking.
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
                <Label>Buyer</Label>
                <Select
                  value={form.buyerId}
                  onChange={(e) => setForm({ ...form, buyerId: e.target.value })}
                >
                  <option value="">-- Select Buyer --</option>
                  {buyers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Shortlisted Supplier</Label>
                <Select
                  value={form.supplierId}
                  onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                >
                  <option value="">-- Optional --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Product</Label>
                <Select
                  value={form.productId}
                  onChange={(e) => setForm({ ...form, productId: e.target.value })}
                >
                  <option value="">-- Select Product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>HS Code</Label>
                <Select
                  value={form.hsCodeId}
                  onChange={(e) => setForm({ ...form, hsCodeId: e.target.value })}
                >
                  <option value="">-- Select HS Code --</option>
                  {hsCodes.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Requested Quantity *</Label>
                <Input
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={form.requestedQuantity}
                  onChange={(e) =>
                    setForm({ ...form, requestedQuantity: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Target Price</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.targetPrice}
                    onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Quoted Price</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.quotedPrice}
                    onChange={(e) => setForm({ ...form, quotedPrice: e.target.value })}
                  />
                </div>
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
              </div>
              <div className="space-y-1">
                <Label>Sourcing Fee Amount</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.sourcingFeeAmount}
                  onChange={(e) =>
                    setForm({ ...form, sourcingFeeAmount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Sourcing Status</Label>
                <Select
                  value={form.sourcingStatus}
                  onChange={(e) => setForm({ ...form, sourcingStatus: e.target.value })}
                >
                  <option value="SEARCHING">Searching</option>
                  <option value="SHORTLISTED">Shortlisted</option>
                  <option value="SAMPLING">Sampling</option>
                  <option value="INSPECTION">Inspection</option>
                  <option value="MATCHED">Matched</option>
                  <option value="CANCELLED">Cancelled</option>
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={form.inspectionRequired}
                onChange={(e) =>
                  setForm({ ...form, inspectionRequired: e.target.checked })
                }
              />
              Quality Inspection Coordination Required
            </label>

            <div className="space-y-1">
              <Label>Specifications Summary</Label>
              <Textarea
                value={form.specificationsSummary}
                onChange={(e) =>
                  setForm({ ...form, specificationsSummary: e.target.value })
                }
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Create Sourcing Project"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Sourcing Project"
        description={`Archive ${deleting?.sourcingCode}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
