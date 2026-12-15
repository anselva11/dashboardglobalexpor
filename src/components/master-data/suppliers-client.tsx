"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Factory, Plus, Pencil, Trash2, CheckCircle2, Eye } from "lucide-react";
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
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils";

export interface SupplierRow {
  id: string;
  supplierCode: string;
  companyId: string | null;
  companyName: string;
  legalBusinessName: string | null;
  country: string;
  province: string | null;
  city: string | null;
  registeredAddress: string | null;
  contactPerson: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  businessRegistrationNo: string | null;
  nib: string | null;
  npwp: string | null;
  businessCategory: string | null;
  productsSupplied: string | null;
  productSpecifications: string | null;
  minimumOrderQuantity: string | null;
  monthlyProductionCapacity: string | null;
  unitPrice: string | null;
  currency: string;
  paymentTerms: string | null;
  incoterms: string | null;
  portOfLoading: string | null;
  exportExperience: string | null;
  certifications: string | null;
  bankName: string | null;
  bankBranch: string | null;
  bankAccountNumber: string | null;
  bankAccountHolder: string | null;
  swiftCode: string | null;
  verificationStatus: string;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

const EMPTY_FORM = {
  companyName: "",
  legalBusinessName: "",
  country: "Indonesia",
  province: "",
  city: "",
  registeredAddress: "",
  contactPerson: "",
  email: "",
  phone: "",
  website: "",
  businessRegistrationNo: "",
  nib: "",
  npwp: "",
  businessCategory: "",
  productsSupplied: "",
  productSpecifications: "",
  minimumOrderQuantity: "",
  monthlyProductionCapacity: "",
  unitPrice: "",
  currency: "USD",
  paymentTerms: "",
  incoterms: "",
  portOfLoading: "",
  exportExperience: "",
  certifications: "",
  bankName: "",
  bankBranch: "",
  bankAccountNumber: "",
  bankAccountHolder: "",
  swiftCode: "",
  verificationStatus: "UNVERIFIED",
  internalNotes: "",
};

export function SuppliersClient({
  initialSuppliers,
  canCreate,
  canEdit,
  canDelete,
  canApprove,
  canExport,
  canSeeBanking,
}: {
  initialSuppliers: SupplierRow[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  canSeeBanking: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialSuppliers);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [viewing, setViewing] = useState<SupplierRow | null>(null);
  const [deleting, setDeleting] = useState<SupplierRow | null>(null);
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

  function openEdit(row: SupplierRow) {
    setEditing(row);
    setForm({
      companyName: row.companyName,
      legalBusinessName: row.legalBusinessName ?? "",
      country: row.country,
      province: row.province ?? "",
      city: row.city ?? "",
      registeredAddress: row.registeredAddress ?? "",
      contactPerson: row.contactPerson,
      email: row.email ?? "",
      phone: row.phone ?? "",
      website: row.website ?? "",
      businessRegistrationNo: row.businessRegistrationNo ?? "",
      nib: row.nib ?? "",
      npwp: row.npwp ?? "",
      businessCategory: row.businessCategory ?? "",
      productsSupplied: row.productsSupplied ?? "",
      productSpecifications: row.productSpecifications ?? "",
      minimumOrderQuantity: row.minimumOrderQuantity ?? "",
      monthlyProductionCapacity: row.monthlyProductionCapacity ?? "",
      unitPrice: row.unitPrice ?? "",
      currency: row.currency || "USD",
      paymentTerms: row.paymentTerms ?? "",
      incoterms: row.incoterms ?? "",
      portOfLoading: row.portOfLoading ?? "",
      exportExperience: row.exportExperience ?? "",
      certifications: row.certifications ?? "",
      bankName: row.bankName ?? "",
      bankBranch: row.bankBranch ?? "",
      bankAccountNumber: row.bankAccountNumber ?? "",
      bankAccountHolder: row.bankAccountHolder ?? "",
      swiftCode: row.swiftCode ?? "",
      verificationStatus: row.verificationStatus,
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
      const res = await fetch("/api/suppliers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save supplier.");
        return;
      }

      if (editing) {
        setRows((prev) =>
          prev.map((r) => (r.id === editing.id ? { ...r, ...json.supplier } : r))
        );
      } else {
        setRows((prev) => [json.supplier, ...prev]);
      }
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(row: SupplierRow, verificationStatus: string) {
    const res = await fetch("/api/suppliers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, action: "VERIFY", verificationStatus }),
    });
    if (res.ok) {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, verificationStatus } : r))
      );
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/suppliers?id=${deleting.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<SupplierRow>[] = [
    { key: "supplierCode", header: "Supplier ID" },
    {
      key: "companyName",
      header: "Company",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.companyName}</p>
          <p className="text-[11px] text-slate-500">
            {r.city ? `${r.city}, ` : ""}
            {r.country}
          </p>
        </div>
      ),
    },
    {
      key: "contactPerson",
      header: "Contact",
      render: (r) => (
        <div>
          <p className="text-slate-800">{r.contactPerson}</p>
          <p className="text-[11px] text-slate-500">{r.phone || r.email || "—"}</p>
        </div>
      ),
    },
    { key: "productsSupplied", header: "Products Supplied" },
    {
      key: "unitPrice",
      header: "Unit Price",
      align: "right",
      render: (r) =>
        r.unitPrice ? formatCurrency(r.unitPrice, r.currency) : "—",
    },
    {
      key: "minimumOrderQuantity",
      header: "MOQ",
      align: "right",
      render: (r) => (r.minimumOrderQuantity ? formatNumber(r.minimumOrderQuantity, 2) : "—"),
    },
    {
      key: "verificationStatus",
      header: "Status",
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
          <Button size="icon" variant="ghost" onClick={() => setViewing(r)} title="Profile">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canApprove && r.verificationStatus !== "VERIFIED" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => handleVerify(r, "VERIFIED")}
              title="Verify Supplier"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            </Button>
          )}
          {canEdit && (
            <Button size="icon" variant="ghost" onClick={() => openEdit(r)} title="Edit">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
          {canDelete && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setDeleting(r)}
              title="Delete"
            >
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
        title="Supplier Database"
        description="Verified domestic and international suppliers, production capacity, legal permits (NIB/NPWP), and export terms."
        actions={
          canCreate ? (
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add Supplier
            </Button>
          ) : null
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search supplier code, company, NIB, products..."
        exportFilename="gei-suppliers"
        exportTitle="PT Global Expor Indonesia — Supplier Directory"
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
            icon={Factory}
            title="No Suppliers Registered"
            description="Your Supplier Database is intentionally empty. Add verified producers, exporters, and manufacturers manually."
            actionLabel={canCreate ? "Add First Supplier" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        }
      />

      {/* Add / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Supplier (${editing.supplierCode})` : "Register New Supplier"}
            </DialogTitle>
            <DialogDescription>
              Duplicate checks run automatically against company name, NIB, and NPWP.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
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
                <Label>Legal Business Name</Label>
                <Input
                  value={form.legalBusinessName}
                  onChange={(e) => setForm({ ...form, legalBusinessName: e.target.value })}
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
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Province</Label>
                  <Input
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>City</Label>
                  <Input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Registered Address</Label>
              <Input
                value={form.registeredAddress}
                onChange={(e) => setForm({ ...form, registeredAddress: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                <Label>Website</Label>
                <Input
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>NIB</Label>
                <Input
                  value={form.nib}
                  onChange={(e) => setForm({ ...form, nib: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>NPWP</Label>
                <Input
                  value={form.npwp}
                  onChange={(e) => setForm({ ...form, npwp: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Business Reg. Number</Label>
                <Input
                  value={form.businessRegistrationNo}
                  onChange={(e) =>
                    setForm({ ...form, businessRegistrationNo: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Business Category</Label>
                <Input
                  value={form.businessCategory}
                  onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Certifications</Label>
                <Input
                  value={form.certifications}
                  onChange={(e) => setForm({ ...form, certifications: e.target.value })}
                  placeholder="ISO, HACCP, SVLK, Halal..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Products Supplied</Label>
                <Input
                  value={form.productsSupplied}
                  onChange={(e) => setForm({ ...form, productsSupplied: e.target.value })}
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
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>MOQ</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.minimumOrderQuantity}
                  onChange={(e) =>
                    setForm({ ...form, minimumOrderQuantity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Monthly Capacity</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.monthlyProductionCapacity}
                  onChange={(e) =>
                    setForm({ ...form, monthlyProductionCapacity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Unit Price</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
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
                <Label>Payment Terms</Label>
                <Input
                  value={form.paymentTerms}
                  onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Incoterms</Label>
                <Input
                  value={form.incoterms}
                  onChange={(e) => setForm({ ...form, incoterms: e.target.value })}
                  placeholder="FOB, CIF, EXW"
                />
              </div>
              <div className="space-y-1">
                <Label>Port of Loading</Label>
                <Input
                  value={form.portOfLoading}
                  onChange={(e) => setForm({ ...form, portOfLoading: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Export Experience</Label>
                <Input
                  value={form.exportExperience}
                  onChange={(e) => setForm({ ...form, exportExperience: e.target.value })}
                />
              </div>
            </div>

            {canSeeBanking && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-[#102B50]">
                  Restricted Banking Information (Finance / Executive Only)
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    placeholder="Bank Name"
                    value={form.bankName}
                    onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  />
                  <Input
                    placeholder="Account Number"
                    value={form.bankAccountNumber}
                    onChange={(e) =>
                      setForm({ ...form, bankAccountNumber: e.target.value })
                    }
                  />
                  <Input
                    placeholder="Account Holder / SWIFT"
                    value={form.swiftCode}
                    onChange={(e) => setForm({ ...form, swiftCode: e.target.value })}
                  />
                </div>
              </div>
            )}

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
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Supplier"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Profile View Modal */}
      <Dialog open={Boolean(viewing)} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewing?.companyName}</DialogTitle>
            <DialogDescription>
              {viewing?.supplierCode} &bull; Registered {formatDate(viewing?.createdAt)}
            </DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Legal Name</p>
                <p className="font-medium">{viewing.legalBusinessName || "—"}</p>
              </div>
              <div>
                <p className="text-slate-500">Location</p>
                <p className="font-medium">
                  {[viewing.city, viewing.province, viewing.country].filter(Boolean).join(", ")}
                </p>
              </div>
              <div>
                <p className="text-slate-500">NIB / NPWP</p>
                <p className="font-medium">
                  {viewing.nib || "—"} / {viewing.npwp || "—"}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Incoterms &amp; Port</p>
                <p className="font-medium">
                  {viewing.incoterms || "—"} &bull; {viewing.portOfLoading || "—"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Products &amp; Specifications</p>
                <p className="font-medium">
                  {viewing.productsSupplied || "—"} ({viewing.productSpecifications || "No specs"})
                </p>
              </div>
              {canSeeBanking && (
                <div className="col-span-2 rounded border border-slate-200 bg-slate-50 p-2.5">
                  <p className="font-semibold text-[#102B50]">Bank Details</p>
                  <p className="mt-0.5">
                    {viewing.bankName || "—"} | Acc: {viewing.bankAccountNumber || "—"} | SWIFT:{" "}
                    {viewing.swiftCode || "—"}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Supplier Record"
        description={`Are you sure you want to archive ${deleting?.companyName}? Soft-deleted records remain preserved in audit logs.`}
        confirmLabel="Archive Supplier"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
