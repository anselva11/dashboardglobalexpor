"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Pencil, Trash2, Link2 } from "lucide-react";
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

export interface ProductRow {
  id: string;
  productCode: string;
  name: string;
  description: string | null;
  countryOfOrigin: string;
  unitOfMeasurement: string;
  grade: string | null;
  specifications: string | null;
  packaging: string | null;
  moq: string | null;
  purchasePrice: string | null;
  sellingPrice: string | null;
  currency: string;
  availableQuantity: string | null;
  certificates: string | null;
  status: string;
  internalNotes: string | null;
  primaryHsCodeId: string | null;
  category?: { id: string; name: string } | null;
  primaryHsCode?: { id: string; hsCodeNumber: string; description: string } | null;
  supplierProducts: Array<{
    id: string;
    unitPrice: string;
    currency: string;
    supplier: { id: string; companyName: string };
  }>;
}

const EMPTY_FORM = {
  name: "",
  categoryName: "",
  description: "",
  primaryHsCodeId: "",
  countryOfOrigin: "Indonesia",
  unitOfMeasurement: "MT",
  grade: "",
  specifications: "",
  packaging: "",
  moq: "",
  purchasePrice: "",
  sellingPrice: "",
  currency: "USD",
  availableQuantity: "",
  certificates: "",
  status: "ACTIVE",
  internalNotes: "",
  supplierId: "",
};

export function ProductsClient({
  initialProducts,
  hsCodes,
  suppliers,
  canCreate,
  canEdit,
  canDelete,
  canExport,
}: {
  initialProducts: ProductRow[];
  hsCodes: Array<{ id: string; hsCodeNumber: string; description: string; jurisdictionCountry: string }>;
  suppliers: Array<{ id: string; supplierCode: string; companyName: string }>;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialProducts);
  const [modalOpen, setModalOpen] = useState(false);
  const [linkModalProduct, setLinkModalProduct] = useState<ProductRow | null>(null);
  const [linkSupplierId, setLinkSupplierId] = useState("");
  const [linkPrice, setLinkPrice] = useState("0");
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: ProductRow) {
    setEditing(row);
    setForm({
      name: row.name,
      categoryName: row.category?.name ?? "",
      description: row.description ?? "",
      primaryHsCodeId: row.primaryHsCodeId ?? "",
      countryOfOrigin: row.countryOfOrigin,
      unitOfMeasurement: row.unitOfMeasurement,
      grade: row.grade ?? "",
      specifications: row.specifications ?? "",
      packaging: row.packaging ?? "",
      moq: row.moq ?? "",
      purchasePrice: row.purchasePrice ?? "",
      sellingPrice: row.sellingPrice ?? "",
      currency: row.currency || "USD",
      availableQuantity: row.availableQuantity ?? "",
      certificates: row.certificates ?? "",
      status: row.status,
      internalNotes: row.internalNotes ?? "",
      supplierId: "",
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/products", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save product.");
        return;
      }
      setModalOpen(false);
      router.refresh();
      const reload = await fetch("/api/products");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.products);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLinkSupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!linkModalProduct || !linkSupplierId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "LINK_SUPPLIER",
          productId: linkModalProduct.id,
          supplierId: linkSupplierId,
          unitPrice: Number(linkPrice || 0),
          currency: linkModalProduct.currency,
        }),
      });
      if (res.ok) {
        setLinkModalProduct(null);
        const reload = await fetch("/api/products");
        if (reload.ok) {
          const list = await reload.json();
          setRows(list.products);
        }
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<ProductRow>[] = [
    { key: "productCode", header: "Product ID" },
    {
      key: "name",
      header: "Product / Commodity",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.name}</p>
          <p className="text-[11px] text-slate-500">
            {r.category?.name || "Uncategorized"} &bull; Origin: {r.countryOfOrigin}
          </p>
        </div>
      ),
    },
    {
      key: "primaryHsCode",
      header: "HS Code",
      render: (r) =>
        r.primaryHsCode ? (
          <span className="font-mono text-xs text-[#102B50]">
            {r.primaryHsCode.hsCodeNumber}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "purchasePrice",
      header: "Purchase / Selling",
      align: "right",
      render: (r) => (
        <div className="tabular-nums text-[11px]">
          <p>Buy: {r.purchasePrice ? formatCurrency(r.purchasePrice, r.currency) : "—"}</p>
          <p className="text-[#102B50] font-medium">
            Sell: {r.sellingPrice ? formatCurrency(r.sellingPrice, r.currency) : "—"}
          </p>
        </div>
      ),
    },
    {
      key: "moq",
      header: "MOQ / Unit",
      render: (r) =>
        `${r.moq ? formatNumber(r.moq, 2) : "—"} ${r.unitOfMeasurement}`,
    },
    {
      key: "supplierProducts",
      header: "Suppliers",
      render: (r) => (
        <span className="text-xs text-slate-600">
          {r.supplierProducts.length > 0
            ? r.supplierProducts.map((sp) => sp.supplier.companyName).join(", ")
            : "None linked"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge variant={statusBadgeVariant(r.status)}>{r.status}</Badge>,
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {canEdit && (
            <Button
              size="icon"
              variant="ghost"
              title="Link Supplier"
              onClick={() => {
                setLinkModalProduct(r);
                setLinkSupplierId(suppliers[0]?.id ?? "");
              }}
            >
              <Link2 className="h-3.5 w-3.5 text-[#2874C7]" />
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
        title="Product & Commodity Master Database"
        description="Manage export/import commodities, specifications, multi-supplier sourcing links, HS Code bindings, and price history."
        actions={
          canCreate ? (
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search product code, name, origin, grade..."
        exportFilename="gei-products"
        exportTitle="PT Global Expor Indonesia — Product Catalog"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={Package}
            title="No Products Registered"
            description="Your Product & Commodity Master Database is empty. Enter actual traded products with specifications and HS Code references."
            actionLabel={canCreate ? "Add First Product" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        }
      />

      {/* Add / Edit Product Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Product (${editing.productCode})` : "Register New Product"}
            </DialogTitle>
            <DialogDescription>
              Price changes are automatically recorded in Product Price History.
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
                <Label>Product Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Product Category</Label>
                <Input
                  value={form.categoryName}
                  onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
                  placeholder="Agricultural / Mining / Industrial"
                />
              </div>
              <div className="space-y-1">
                <Label>Linked HS Code</Label>
                <Select
                  value={form.primaryHsCodeId}
                  onChange={(e) => setForm({ ...form, primaryHsCodeId: e.target.value })}
                >
                  <option value="">-- Select Verified HS Code --</option>
                  {hsCodes.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hsCodeNumber} ({h.jurisdictionCountry}) — {h.description.slice(0, 40)}
                    </option>
                  ))}
                </Select>
              </div>
              {!editing && (
                <div className="space-y-1">
                  <Label>Primary Supplier Reference</Label>
                  <Select
                    value={form.supplierId}
                    onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                  >
                    <option value="">-- Optional Supplier --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.companyName} ({s.supplierCode})
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <div className="space-y-1">
                <Label>Country of Origin *</Label>
                <Input
                  required
                  value={form.countryOfOrigin}
                  onChange={(e) => setForm({ ...form, countryOfOrigin: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Unit of Measurement *</Label>
                <Input
                  required
                  value={form.unitOfMeasurement}
                  onChange={(e) =>
                    setForm({ ...form, unitOfMeasurement: e.target.value })
                  }
                  placeholder="MT, KG, Container, PCS"
                />
              </div>
              <div className="space-y-1">
                <Label>Grade</Label>
                <Input
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Packaging</Label>
                <Input
                  value={form.packaging}
                  onChange={(e) => setForm({ ...form, packaging: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>MOQ</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.moq}
                  onChange={(e) => setForm({ ...form, moq: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Available Quantity</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.availableQuantity}
                  onChange={(e) =>
                    setForm({ ...form, availableQuantity: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Purchase Price</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Selling Price</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.sellingPrice}
                    onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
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
            </div>

            <div className="space-y-1">
              <Label>Product Specifications</Label>
              <Textarea
                value={form.specifications}
                onChange={(e) => setForm({ ...form, specifications: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Product"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Link Additional Supplier Modal */}
      <Dialog
        open={Boolean(linkModalProduct)}
        onOpenChange={(o) => !o && setLinkModalProduct(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link Supplier to {linkModalProduct?.name}</DialogTitle>
            <DialogDescription>
              Associate multiple verified suppliers with independent unit pricing.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleLinkSupplier} className="space-y-3">
            <div className="space-y-1">
              <Label>Select Supplier</Label>
              <Select
                required
                value={linkSupplierId}
                onChange={(e) => setLinkSupplierId(e.target.value)}
              >
                <option value="">-- Select Supplier --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.companyName} ({s.supplierCode})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Supplier Unit Price ({linkModalProduct?.currency})</Label>
              <Input
                type="number"
                step="any"
                min="0"
                required
                value={linkPrice}
                onChange={(e) => setLinkPrice(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLinkModalProduct(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Link Supplier
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Product"
        description={`Archive ${deleting?.name}?`}
        confirmLabel="Archive Product"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
