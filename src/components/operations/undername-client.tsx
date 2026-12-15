"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCheck2, Plus, ShieldCheck, Trash2 } from "lucide-react";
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

interface UndernameRow {
  id: string;
  undernameCode: string;
  serviceType: string;
  actualOwnerName: string;
  contractingCompany: string;
  exporterOrImporterOfRecord: string;
  currency: string;
  goodsValue: string;
  totalClientCharges: string;
  grossServiceMargin: string;
  complianceReviewStatus: string;
  legalAuthorizationRef: string | null;
  client?: { companyName: string } | null;
  hsCode?: { hsCodeNumber: string } | null;
}

interface LookupOption {
  id: string;
  label: string;
}

const EMPTY_FORM = {
  serviceType: "UNDERNAME_EXPORT",
  clientId: "",
  actualOwnerName: "",
  actualOwnerTaxId: "",
  contractingCompany: "",
  exporterOrImporterOfRecord: "PT Global Expor Indonesia",
  supplierId: "",
  buyerId: "",
  productId: "",
  hsCodeId: "",
  quantity: "1",
  goodsValue: "0",
  currency: "USD",
  incoterms: "FOB",
  portOfLoading: "",
  portOfDestination: "",
  freightCost: "0",
  insuranceCost: "0",
  customsCost: "0",
  undernameFee: "0",
  documentationFee: "0",
  additionalServiceFee: "0",
  thirdPartyDisbursements: "0",
  actualOperationalCost: "0",
  legalAuthorizationRef: "",
  contractReference: "",
  notes: "",
};

export function UndernameClient({
  initialProjects,
  clients,
  suppliers,
  buyers,
  products,
  hsCodes,
  canCreate,
  canApprove,
  canDelete,
  canExport,
}: {
  initialProjects: UndernameRow[];
  clients: LookupOption[];
  suppliers: LookupOption[];
  buyers: LookupOption[];
  products: LookupOption[];
  hsCodes: LookupOption[];
  canCreate: boolean;
  canApprove: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialProjects);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<UndernameRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/undername", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save undername project.");
        return;
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      const reload = await fetch("/api/undername");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.projects);
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleComplianceApprove(row: UndernameRow) {
    const res = await fetch("/api/undername", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: row.id,
        complianceReviewStatus: "COMPLIANT_APPROVED",
        complianceNotes: "Authorized legal documentation & ownership verified.",
      }),
    });
    if (res.ok) {
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id ? { ...r, complianceReviewStatus: "COMPLIANT_APPROVED" } : r
        )
      );
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/undername?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<UndernameRow>[] = [
    { key: "undernameCode", header: "Undername ID" },
    {
      key: "serviceType",
      header: "Service Type",
      render: (r) => <Badge variant="navy">{r.serviceType.replace(/_/g, " ")}</Badge>,
    },
    {
      key: "actualOwnerName",
      header: "Actual Owner & Parties",
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-slate-900">Owner: {r.actualOwnerName}</p>
          <p className="text-[11px] text-slate-500">
            Client: {r.client?.companyName || r.contractingCompany} &bull; EoR/IoR:{" "}
            {r.exporterOrImporterOfRecord}
          </p>
        </div>
      ),
    },
    {
      key: "totalClientCharges",
      header: "Client Charges / Service Margin",
      align: "right",
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-medium">{formatCurrency(r.totalClientCharges, r.currency)}</p>
          <p className="text-[11px] text-emerald-700">
            Margin: {formatCurrency(r.grossServiceMargin, r.currency)}
          </p>
        </div>
      ),
    },
    {
      key: "complianceReviewStatus",
      header: "Compliance Review",
      render: (r) => (
        <div>
          <Badge variant={statusBadgeVariant(r.complianceReviewStatus)}>
            {r.complianceReviewStatus.replace(/_/g, " ")}
          </Badge>
          <p className="mt-0.5 text-[10px] text-slate-400">
            Auth Ref: {r.legalAuthorizationRef || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {canApprove && r.complianceReviewStatus !== "COMPLIANT_APPROVED" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleComplianceApprove(r)}
              title="Approve Compliance"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Approve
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
        title="Undername Export & Import Services"
        description="Compliant Exporter/Importer of Record arrangements separating actual goods owner, contracting client, legal authorization, and service fees."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Undername Project
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search undername code, owner, client, authorization..."
        exportFilename="gei-undername-projects"
        exportTitle="PT Global Expor Indonesia — Undername Services"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={FileCheck2}
            title="No Undername Projects Recorded"
            description="All Undername Export/Import projects require valid contractual authorization, explicit goods ownership disclosure, and compliance approval prior to execution."
            actionLabel={canCreate ? "Create Undername Project" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>New Undername Export / Import Project</DialogTitle>
            <DialogDescription>
              Compliance Rule: Actual goods owner, contracting client, and Exporter/Importer of Record must be truthfully declared.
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
                <Label>Service Type *</Label>
                <Select
                  value={form.serviceType}
                  onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                >
                  <option value="UNDERNAME_EXPORT">Undername Export</option>
                  <option value="UNDERNAME_IMPORT">Undername Import</option>
                  <option value="EXPORTER_OF_RECORD">Exporter of Record Arrangement</option>
                  <option value="IMPORTER_OF_RECORD">Importer of Record Arrangement</option>
                  <option value="EXPORT_DOCUMENTATION">Export Documentation Coordination</option>
                  <option value="IMPORT_DOCUMENTATION">Import Documentation Coordination</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Contracting Client *</Label>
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
                <Label>Actual Goods Owner *</Label>
                <Input
                  required
                  value={form.actualOwnerName}
                  onChange={(e) => setForm({ ...form, actualOwnerName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Actual Owner Tax ID / NPWP</Label>
                <Input
                  value={form.actualOwnerTaxId}
                  onChange={(e) => setForm({ ...form, actualOwnerTaxId: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Contracting Company *</Label>
                <Input
                  required
                  value={form.contractingCompany}
                  onChange={(e) => setForm({ ...form, contractingCompany: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Exporter / Importer of Record *</Label>
                <Input
                  required
                  value={form.exporterOrImporterOfRecord}
                  onChange={(e) =>
                    setForm({ ...form, exporterOrImporterOfRecord: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Legal Authorization / POA Ref *</Label>
                <Input
                  required
                  placeholder="Agreement / Power of Attorney No."
                  value={form.legalAuthorizationRef}
                  onChange={(e) =>
                    setForm({ ...form, legalAuthorizationRef: e.target.value })
                  }
                />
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
                <Label>Supplier</Label>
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
                <Label>Buyer</Label>
                <Select
                  value={form.buyerId}
                  onChange={(e) => setForm({ ...form, buyerId: e.target.value })}
                >
                  <option value="">-- Optional --</option>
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
                  <Label>Goods Value</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={form.goodsValue}
                    onChange={(e) => setForm({ ...form, goodsValue: e.target.value })}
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

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Undername Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.undernameFee}
                  onChange={(e) => setForm({ ...form, undernameFee: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Documentation Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.documentationFee}
                  onChange={(e) =>
                    setForm({ ...form, documentationFee: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Additional Service Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.additionalServiceFee}
                  onChange={(e) =>
                    setForm({ ...form, additionalServiceFee: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Operational Cost</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.actualOperationalCost}
                  onChange={(e) =>
                    setForm({ ...form, actualOperationalCost: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Freight Pass-Through</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.freightCost}
                  onChange={(e) => setForm({ ...form, freightCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Insurance Pass-Through</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.insuranceCost}
                  onChange={(e) => setForm({ ...form, insuranceCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Customs Pass-Through</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.customsCost}
                  onChange={(e) => setForm({ ...form, customsCost: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>3rd-Party Disbursements</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.thirdPartyDisbursements}
                  onChange={(e) =>
                    setForm({ ...form, thirdPartyDisbursements: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Compliance &amp; Execution Notes</Label>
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
                {saving ? "Submitting..." : "Submit for Compliance Review"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Undername Project"
        description={`Archive ${deleting?.undernameCode}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
