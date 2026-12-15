"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Plus, Trash2 } from "lucide-react";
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
import { calculateTradingFinancials } from "@/lib/finance/calculator";

interface TradingOrderRow {
  id: string;
  tradingCode: string;
  tradingCategory: string;
  quantity: string;
  purchasePrice: string;
  sellingPrice: string;
  currency: string;
  revenue: string;
  grossProfit: string;
  netProfit: string;
  incoterms: string | null;
  portOfLoading: string | null;
  portOfDestination: string | null;
  paymentStatus: string;
  shipmentStatus: string;
  supplier?: { id: string; companyName: string } | null;
  buyer?: { id: string; companyName: string } | null;
  product?: { id: string; name: string } | null;
  hsCode?: { id: string; hsCodeNumber: string } | null;
  transaction?: { transactionCode: string; transactionStatus: string } | null;
}

interface LookupOption {
  id: string;
  label: string;
}

const EMPTY_FORM = {
  tradingCategory: "EXPORT_TRADING",
  supplierId: "",
  buyerId: "",
  productId: "",
  hsCodeId: "",
  quantity: "1",
  purchasePrice: "0",
  sellingPrice: "0",
  currency: "USD",
  exchangeRate: "1",
  incoterms: "FOB",
  portOfLoading: "",
  portOfDestination: "",
  freightCost: "0",
  insuranceCost: "0",
  inlandTransportCost: "0",
  packagingCost: "0",
  inspectionCost: "0",
  customsAndTaxCost: "0",
  otherOperationalCost: "0",
  contractReference: "",
  purchaseOrderNumber: "",
  salesOrderNumber: "",
  notes: "",
};

export function TradingClient({
  initialOrders,
  suppliers,
  buyers,
  products,
  hsCodes,
  canCreate,
  canDelete,
  canExport,
}: {
  initialOrders: TradingOrderRow[];
  suppliers: LookupOption[];
  buyers: LookupOption[];
  products: LookupOption[];
  hsCodes: LookupOption[];
  canCreate: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialOrders);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<TradingOrderRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const liveCalc = useMemo(() => {
    try {
      return calculateTradingFinancials({
        quantity: form.quantity || "1",
        purchaseUnitPrice: form.purchasePrice || "0",
        sellingUnitPrice: form.sellingPrice || "0",
        freightCost: form.freightCost || "0",
        insuranceCost: form.insuranceCost || "0",
        inlandTransportCost: form.inlandTransportCost || "0",
        packagingCost: form.packagingCost || "0",
        inspectionCost: form.inspectionCost || "0",
        customsAndTaxCost: form.customsAndTaxCost || "0",
        otherOperationalCost: form.otherOperationalCost || "0",
      });
    } catch {
      return null;
    }
  }, [form]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create trading order.");
        return;
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      const reload = await fetch("/api/trading");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.orders);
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
      const res = await fetch(`/api/trading?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<TradingOrderRow>[] = [
    {
      key: "tradingCode",
      header: "Trading / Txn ID",
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#102B50]">{r.tradingCode}</p>
          <p className="text-[10px] text-slate-400">
            {r.transaction?.transactionCode || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "tradingCategory",
      header: "Category",
      render: (r) => (
        <Badge variant="navy">{r.tradingCategory.replace(/_/g, " ")}</Badge>
      ),
    },
    {
      key: "supplier",
      header: "Supplier -> Buyer",
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">{r.supplier?.companyName || "—"}</p>
          <p className="text-[11px] text-slate-500">
            to {r.buyer?.companyName || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "product",
      header: "Product / Qty",
      render: (r) => (
        <div>
          <p>{r.product?.name || "—"}</p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Qty: {formatNumber(r.quantity, 2)} &bull; HS: {r.hsCode?.hsCodeNumber || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "revenue",
      header: "Revenue / Gross Profit",
      align: "right",
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-medium text-slate-900">
            {formatCurrency(r.revenue, r.currency)}
          </p>
          <p className="text-[11px] text-emerald-700">
            GP: {formatCurrency(r.grossProfit, r.currency)}
          </p>
        </div>
      ),
    },
    {
      key: "paymentStatus",
      header: "Payment / Shipment",
      render: (r) => (
        <div className="flex flex-col gap-1">
          <Badge variant={statusBadgeVariant(r.paymentStatus)}>{r.paymentStatus}</Badge>
          <Badge variant={statusBadgeVariant(r.shipmentStatus)}>
            {r.shipmentStatus.replace(/_/g, " ")}
          </Badge>
        </div>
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
        title="Export & Import Trading Management"
        description="Manage principal Export, Import, General, Commodity, and International Procurement contracts with exact landed-cost margin calculation."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Trading Order
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search trading code, category, supplier, buyer..."
        exportFilename="gei-trading-orders"
        exportTitle="PT Global Expor Indonesia — Trading Orders"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={ArrowLeftRight}
            title="No Trading Orders Recorded"
            description="Your Export & Import Trading ledger is empty. Create a trading order linked to verified suppliers, buyers, and HS codes."
            actionLabel={canCreate ? "Create First Trading Order" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>New Export / Import Trading Order</DialogTitle>
            <DialogDescription>
              Automatically creates a linked unified Transaction and computes Gross/Net Profit using Decimal arithmetic.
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
                <Label>Trading Category *</Label>
                <Select
                  value={form.tradingCategory}
                  onChange={(e) => setForm({ ...form, tradingCategory: e.target.value })}
                >
                  <option value="EXPORT_TRADING">Export Trading</option>
                  <option value="IMPORT_TRADING">Import Trading</option>
                  <option value="GENERAL_TRADING">General Trading</option>
                  <option value="COMMODITY_TRADING">Commodity Trading</option>
                  <option value="INTERNATIONAL_PROCUREMENT">International Procurement</option>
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
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Qty *</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0.0001"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Currency *</Label>
                  <Input
                    maxLength={3}
                    required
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
              </div>
              <div className="space-y-1">
                <Label>Purchase Unit Price *</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Selling Unit Price *</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Incoterms</Label>
                <Input
                  value={form.incoterms}
                  onChange={(e) => setForm({ ...form, incoterms: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Port of Loading</Label>
                  <Input
                    value={form.portOfLoading}
                    onChange={(e) => setForm({ ...form, portOfLoading: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Port of Destination</Label>
                  <Input
                    value={form.portOfDestination}
                    onChange={(e) =>
                      setForm({ ...form, portOfDestination: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Freight Cost</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.freightCost}
                  onChange={(e) => setForm({ ...form, freightCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Insurance Cost</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.insuranceCost}
                  onChange={(e) => setForm({ ...form, insuranceCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Inland Transport</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.inlandTransportCost}
                  onChange={(e) =>
                    setForm({ ...form, inlandTransportCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Packaging</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.packagingCost}
                  onChange={(e) => setForm({ ...form, packagingCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Inspection</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.inspectionCost}
                  onChange={(e) => setForm({ ...form, inspectionCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Customs &amp; Tax</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.customsAndTaxCost}
                  onChange={(e) =>
                    setForm({ ...form, customsAndTaxCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Other Costs</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.otherOperationalCost}
                  onChange={(e) =>
                    setForm({ ...form, otherOperationalCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Contract Ref</Label>
                <Input
                  value={form.contractReference}
                  onChange={(e) =>
                    setForm({ ...form, contractReference: e.target.value })
                  }
                />
              </div>
            </div>

            {liveCalc && (
              <div className="grid grid-cols-4 gap-2 rounded-md border border-[#102B50]/15 bg-[#102B50]/5 p-3 text-xs">
                <div>
                  <p className="text-slate-500">Revenue</p>
                  <p className="font-semibold tabular-nums text-[#102B50]">
                    {formatCurrency(liveCalc.revenue, form.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Total Direct Costs</p>
                  <p className="font-semibold tabular-nums">
                    {formatCurrency(liveCalc.totalDirectCosts, form.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Gross Profit</p>
                  <p className="font-semibold tabular-nums text-emerald-700">
                    {formatCurrency(liveCalc.grossProfit, form.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Gross Margin</p>
                  <p className="font-semibold tabular-nums text-[#2874C7]">
                    {liveCalc.grossMarginPercent}%
                  </p>
                </div>
              </div>
            )}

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
                {saving ? "Saving..." : "Create Trading Order"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Trading Order"
        description={`Archive ${deleting?.tradingCode}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
