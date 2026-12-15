"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Plus, Pencil, Trash2, CheckCircle2 } from "lucide-react";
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

export interface BuyerRow {
  id: string;
  buyerCode: string;
  companyName: string;
  country: string;
  businessAddress: string | null;
  contactPerson: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  buyerType: string | null;
  industry: string | null;
  requiredProducts: string | null;
  productSpecifications: string | null;
  estimatedOrderQuantity: string | null;
  targetPrice: string | null;
  targetCurrency: string;
  destinationPort: string | null;
  preferredIncoterms: string | null;
  paymentTerms: string | null;
  importLicenseInfo: string | null;
  verificationStatus: string;
  tradeHistorySummary: string | null;
  internalNotes: string | null;
}

const EMPTY_FORM = {
  companyName: "",
  country: "",
  businessAddress: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  buyerType: "",
  industry: "",
  requiredProducts: "",
  productSpecifications: "",
  estimatedOrderQuantity: "",
  targetPrice: "",
  targetCurrency: "USD",
  destinationPort: "",
  preferredIncoterms: "",
  paymentTerms: "",
  importLicenseInfo: "",
  verificationStatus: "UNVERIFIED",
  tradeHistorySummary: "",
  internalNotes: "",
};

export function BuyersClient({
  initialBuyers,
  canCreate,
  canEdit,
  canDelete,
  canApprove,
  canExport,
}: {
  initialBuyers: BuyerRow[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialBuyers);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BuyerRow | null>(null);
  const [deleting, setDeleting] = useState<BuyerRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (statusFilter === "ALL") return rows;
    return rows.filter((r) => r.verificationStatus === statusFilter);
  }, [rows, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: BuyerRow) {
    setEditing(row);
    setForm({
      companyName: row.companyName,
      country: row.country,
      businessAddress: row.businessAddress ?? "",
      contactPerson: row.contactPerson,
      email: row.email ?? "",
      phone: row.phone ?? "",
      website: row.website ?? "",
      buyerType: row.buyerType ?? "",
      industry: row.industry ?? "",
      requiredProducts: row.requiredProducts ?? "",
      productSpecifications: row.productSpecifications ?? "",
      estimatedOrderQuantity: row.estimatedOrderQuantity ?? "",
      targetPrice: row.targetPrice ?? "",
      targetCurrency: row.targetCurrency || "USD",
      destinationPort: row.destinationPort ?? "",
      preferredIncoterms: row.preferredIncoterms ?? "",
      paymentTerms: row.paymentTerms ?? "",
      importLicenseInfo: row.importLicenseInfo ?? "",
      verificationStatus: row.verificationStatus,
      tradeHistorySummary: row.tradeHistorySummary ?? "",
      internalNotes: row.internalNotes ?? "",
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/buyers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save buyer.");
        return;
      }
      if (editing) {
        setRows((prev) =>
          prev.map((r) => (r.id === editing.id ? { ...r, ...json.buyer } : r))
        );
      } else {
        setRows((prev) => [json.buyer, ...prev]);
      }
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(row: BuyerRow) {
    const res = await fetch("/api/buyers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: row.id,
        action: "VERIFY",
        verificationStatus: "VERIFIED",
      }),
    });
    if (res.ok) {
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id ? { ...r, verificationStatus: "VERIFIED" } : r
        )
      );
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/buyers?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<BuyerRow>[] = [
    { key: "buyerCode", header: "Buyer ID" },
    {
      key: "companyName",
      header: "Company",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.companyName}</p>
          <p className="text-[11px] text-slate-500">{r.country}</p>
        </div>
      ),
    },
    { key: "requiredProducts", header: "Required Products" },
    {
      key: "estimatedOrderQuantity",
      header: "Est. Qty",
      align: "right",
      render: (r) =>
        r.estimatedOrderQuantity ? formatNumber(r.estimatedOrderQuantity, 2) : "—",
    },
    {
      key: "targetPrice",
      header: "Target Price",
      align: "right",
      render: (r) =>
        r.targetPrice ? formatCurrency(r.targetPrice, r.targetCurrency) : "—",
    },
    { key: "destinationPort", header: "Destination Port" },
    {
      key: "verificationStatus",
      header: "Verification",
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.verificationStatus)}>
          {r.verificationStatus.replace(/_/g, " ")}
        </Badge>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {canApprove && r.verificationStatus !== "VERIFIED" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => handleVerify(r)}
              title="Verify Buyer"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            </Button>
          )}
          {canEdit && (
            <Button size="icon" variant="ghost" onClick={() => openEdit(r)}>
              <Pencil className="h-3.5 w-3.5" />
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
        title="International Buyer Database"
        description="Overseas importers, distributors, product demand requirements, target pricing, and import license verification."
        actions={
          canCreate ? (
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add Buyer
            </Button>
          ) : null
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search buyer code, company, country, product..."
        exportFilename="gei-buyers"
        exportTitle="PT Global Expor Indonesia — Buyer Directory"
        canExport={canExport}
        filterElement={
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 w-44"
          >
            <option value="ALL">All Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="UNVERIFIED">Unverified</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        }
        emptyState={
          <EmptyState
            icon={Globe}
            title="No International Buyers Registered"
            description="Your Buyer Database is empty. Enter verified international buyers and their sourcing requirements."
            actionLabel={canCreate ? "Add First Buyer" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Buyer (${editing.buyerCode})` : "Register International Buyer"}
            </DialogTitle>
            <DialogDescription>
              All buyer entities are linked to the controlled legal Company registry.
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
                <Label>Company Name *</Label>
                <Input
                  required
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Country *</Label>
                <Input
                  required
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Business Address</Label>
                <Input
                  value={form.businessAddress}
                  onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Contact Person *</Label>
                <Input
                  required
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone / WhatsApp</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Buyer Type / Industry</Label>
                <Input
                  value={form.buyerType}
                  onChange={(e) => setForm({ ...form, buyerType: e.target.value })}
                  placeholder="Importer / Wholesaler / Manufacturer"
                />
              </div>
              <div className="space-y-1">
                <Label>Required Products</Label>
                <Input
                  value={form.requiredProducts}
                  onChange={(e) => setForm({ ...form, requiredProducts: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Product Specifications</Label>
                <Input
                  value={form.productSpecifications}
                  onChange={(e) =>
                    setForm({ ...form, productSpecifications: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Estimated Order Quantity</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.estimatedOrderQuantity}
                  onChange={(e) =>
                    setForm({ ...form, estimatedOrderQuantity: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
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
                  <Label>Currency</Label>
                  <Input
                    maxLength={3}
                    value={form.targetCurrency}
                    onChange={(e) =>
                      setForm({ ...form, targetCurrency: e.target.value.toUpperCase() })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Destination Port</Label>
                <Input
                  value={form.destinationPort}
                  onChange={(e) => setForm({ ...form, destinationPort: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Preferred Incoterms</Label>
                <Input
                  value={form.preferredIncoterms}
                  onChange={(e) => setForm({ ...form, preferredIncoterms: e.target.value })}
                  placeholder="CIF, FOB, CFR"
                />
              </div>
              <div className="space-y-1">
                <Label>Payment Terms</Label>
                <Input
                  value={form.paymentTerms}
                  onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Import License Information</Label>
                <Input
                  value={form.importLicenseInfo}
                  onChange={(e) => setForm({ ...form, importLicenseInfo: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Internal Notes</Label>
              <Textarea
                value={form.internalNotes}
                onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Buyer"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Buyer Record"
        description={`Archive ${deleting?.companyName}?`}
        confirmLabel="Archive Buyer"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
