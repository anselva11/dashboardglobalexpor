"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Handshake, Plus, Trash2 } from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";
import { calculateBrokerageCommission } from "@/lib/finance/calculator";

interface BrokerageRow {
  id: string;
  brokerageCode: string;
  opportunitySource: string;
  dealTitle: string;
  dealValue: string;
  currency: string;
  commissionModel: string;
  commissionRate: string;
  calculatedCommission: string;
  dealStatus: string;
  paymentStatus: string;
  contractReference: string | null;
  supplier?: { companyName: string } | null;
  buyer?: { companyName: string } | null;
  product?: { name: string } | null;
}

interface LookupOption {
  id: string;
  label: string;
}

const EMPTY_FORM = {
  opportunitySource: "Supplier Representation",
  dealTitle: "",
  supplierId: "",
  buyerId: "",
  productId: "",
  hsCodeId: "",
  dealValue: "0",
  currency: "USD",
  commissionModel: "PERCENTAGE" as "FIXED" | "PERCENTAGE" | "SUCCESS_FEE" | "RETAINER" | "CUSTOM",
  commissionRate: "0",
  fixedCommission: "0",
  retainerFee: "0",
  brokerageAgreementRef: "",
  commissionAgreementRef: "",
  dealStatus: "NEGOTIATION",
  contractReference: "",
  notes: "",
};

export function BrokerageClient({
  initialProjects,
  suppliers,
  buyers,
  products,
  hsCodes,
  canCreate,
  canDelete,
  canExport,
}: {
  initialProjects: BrokerageRow[];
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
  const [deleting, setDeleting] = useState<BrokerageRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewCommission = useMemo(() => {
    try {
      return calculateBrokerageCommission({
        dealValue: form.dealValue || "0",
        commissionModel: form.commissionModel,
        commissionRate: form.commissionRate || "0",
        fixedCommission: form.fixedCommission || "0",
        retainerFee: form.retainerFee || "0",
      }).calculatedCommission;
    } catch {
      return "0.00";
    }
  }, [form]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/brokerage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save brokerage project.");
        return;
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      const reload = await fetch("/api/brokerage");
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
      const res = await fetch(`/api/brokerage?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<BrokerageRow>[] = [
    { key: "brokerageCode", header: "Brokerage ID" },
    {
      key: "dealTitle",
      header: "Deal & Source",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.dealTitle}</p>
          <p className="text-[11px] text-slate-500">{r.opportunitySource}</p>
        </div>
      ),
    },
    {
      key: "supplier",
      header: "Matched Parties",
      render: (r) => (
        <div className="text-xs">
          <p>{r.supplier?.companyName || "—"}</p>
          <p className="text-[11px] text-slate-500">to {r.buyer?.companyName || "—"}</p>
        </div>
      ),
    },
    {
      key: "dealValue",
      header: "Deal Value",
      align: "right",
      render: (r) => formatCurrency(r.dealValue, r.currency),
    },
    {
      key: "calculatedCommission",
      header: "Commission",
      align: "right",
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-semibold text-emerald-700">
            {formatCurrency(r.calculatedCommission, r.currency)}
          </p>
          <p className="text-[10px] text-slate-400">{r.commissionModel}</p>
        </div>
      ),
    },
    {
      key: "dealStatus",
      header: "Status",
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.dealStatus)}>
          {r.dealStatus.replace(/_/g, " ")}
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
        title="Supplier & Buyer Brokerage Management"
        description="Track deal negotiations, opportunity sources, commission agreements, and duplicate-protected commission calculations."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Brokerage Deal
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search deal title, source, supplier, buyer..."
        exportFilename="gei-brokerage"
        exportTitle="PT Global Expor Indonesia — Brokerage Deals"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={Handshake}
            title="No Brokerage Deals Recorded"
            description="Your Brokerage ledger is empty. Record supplier or buyer brokerage opportunities with explicit commission models."
            actionLabel={canCreate ? "Create Brokerage Deal" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>New Brokerage Deal</DialogTitle>
            <DialogDescription>
              Tracks opportunity source and prevents duplicate commission agreements on identical contracts.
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
                <Label>Deal Title *</Label>
                <Input
                  required
                  value={form.dealTitle}
                  onChange={(e) => setForm({ ...form, dealTitle: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Opportunity Source *</Label>
                <Select
                  value={form.opportunitySource}
                  onChange={(e) =>
                    setForm({ ...form, opportunitySource: e.target.value })
                  }
                >
                  <option value="Supplier Representation">Supplier Representation</option>
                  <option value="Buyer Representation">Buyer Representation</option>
                  <option value="Direct Trade Inquiry">Direct Trade Inquiry</option>
                  <option value="Partner Referral">Partner Referral</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Supplier</Label>
                <Select
                  value={form.supplierId}
                  onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                >
                  <option value="">-- Select Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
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
                <Label>Product</Label>
                <Select
                  value={form.productId}
                  onChange={(e) => setForm({ ...form, productId: e.target.value })}
                >
                  <option value="">-- Optional --</option>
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
                  <option value="">-- Optional --</option>
                  {hsCodes.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Deal Value *</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={form.dealValue}
                  onChange={(e) => setForm({ ...form, dealValue: e.target.value })}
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
              <div className="space-y-1">
                <Label>Commission Model</Label>
                <Select
                  value={form.commissionModel}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      commissionModel: e.target.value as typeof form.commissionModel,
                    })
                  }
                >
                  <option value="PERCENTAGE">Percentage Commission</option>
                  <option value="FIXED">Fixed Commission</option>
                  <option value="SUCCESS_FEE">Success Fee (%)</option>
                  <option value="RETAINER">Retainer Fee</option>
                  <option value="CUSTOM">Custom Agreement</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Commission Rate (%)</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.commissionRate}
                  onChange={(e) => setForm({ ...form, commissionRate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Fixed Commission</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.fixedCommission}
                  onChange={(e) => setForm({ ...form, fixedCommission: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Retainer Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.retainerFee}
                  onChange={(e) => setForm({ ...form, retainerFee: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Contract Reference</Label>
                <Input
                  value={form.contractReference}
                  onChange={(e) =>
                    setForm({ ...form, contractReference: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Brokerage Agreement Ref</Label>
                <Input
                  value={form.brokerageAgreementRef}
                  onChange={(e) =>
                    setForm({ ...form, brokerageAgreementRef: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Deal Status</Label>
                <Select
                  value={form.dealStatus}
                  onChange={(e) => setForm({ ...form, dealStatus: e.target.value })}
                >
                  <option value="LEAD">Lead</option>
                  <option value="NEGOTIATION">Negotiation</option>
                  <option value="AGREEMENT_SIGNED">Agreement Signed</option>
                  <option value="CLOSED_WON">Closed Won</option>
                  <option value="CLOSED_LOST">Closed Lost</option>
                </Select>
              </div>
            </div>

            <div className="rounded-md border border-[#102B50]/15 bg-[#102B50]/5 p-3 text-xs flex justify-between">
              <span className="text-slate-600">Calculated Commission:</span>
              <span className="font-semibold tabular-nums text-[#102B50]">
                {formatCurrency(previewCommission, form.currency)}
              </span>
            </div>

            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Create Brokerage Deal"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Brokerage Deal"
        description={`Archive ${deleting?.brokerageCode}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
