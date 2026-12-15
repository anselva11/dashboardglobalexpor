"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Plus, Pencil, Trash2, CheckCircle2 } from "lucide-react";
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
import { formatDate } from "@/lib/utils";

export interface HsCodeRow {
  id: string;
  hsCodeId: string;
  hsCodeNumber: string;
  description: string;
  classificationLevel: string;
  chapter: string;
  heading: string | null;
  subheading: string | null;
  jurisdictionCountry: string;
  importDutyRate: string;
  exportDutyRate: string;
  vatRate: string;
  otherApplicableTaxes: string | null;
  restrictions: string | null;
  requiredPermits: string | null;
  regulatoryReferences: string | null;
  effectiveDate: string | null;
  expirationDate: string | null;
  verificationStatus: string;
  sourceReference: string;
  lastVerifiedDate: string | null;
  internalNotes: string | null;
}

const EMPTY_FORM = {
  hsCodeNumber: "",
  description: "",
  classificationLevel: "NATIONAL_TARIFF",
  chapter: "",
  heading: "",
  subheading: "",
  jurisdictionCountry: "Indonesia",
  importDutyRate: "0",
  exportDutyRate: "0",
  vatRate: "11",
  otherApplicableTaxes: "",
  restrictions: "",
  requiredPermits: "",
  regulatoryReferences: "",
  effectiveDate: "",
  expirationDate: "",
  verificationStatus: "PENDING_REVIEW",
  sourceReference: "",
  lastVerifiedDate: "",
  internalNotes: "",
};

export function HsCodesClient({
  initialHsCodes,
  canCreate,
  canEdit,
  canDelete,
  canApprove,
  canExport,
}: {
  initialHsCodes: HsCodeRow[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialHsCodes);
  const [jurisdictionFilter, setJurisdictionFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HsCodeRow | null>(null);
  const [deleting, setDeleting] = useState<HsCodeRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const jurisdictions = useMemo(
    () => Array.from(new Set(rows.map((r) => r.jurisdictionCountry))),
    [rows]
  );

  const filtered = useMemo(() => {
    if (jurisdictionFilter === "ALL") return rows;
    return rows.filter((r) => r.jurisdictionCountry === jurisdictionFilter);
  }, [rows, jurisdictionFilter]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: HsCodeRow) {
    setEditing(row);
    setForm({
      hsCodeNumber: row.hsCodeNumber,
      description: row.description,
      classificationLevel: row.classificationLevel,
      chapter: row.chapter,
      heading: row.heading ?? "",
      subheading: row.subheading ?? "",
      jurisdictionCountry: row.jurisdictionCountry,
      importDutyRate: row.importDutyRate,
      exportDutyRate: row.exportDutyRate,
      vatRate: row.vatRate,
      otherApplicableTaxes: row.otherApplicableTaxes ?? "",
      restrictions: row.restrictions ?? "",
      requiredPermits: row.requiredPermits ?? "",
      regulatoryReferences: row.regulatoryReferences ?? "",
      effectiveDate: row.effectiveDate ? row.effectiveDate.slice(0, 10) : "",
      expirationDate: row.expirationDate ? row.expirationDate.slice(0, 10) : "",
      verificationStatus: row.verificationStatus,
      sourceReference: row.sourceReference,
      lastVerifiedDate: row.lastVerifiedDate ? row.lastVerifiedDate.slice(0, 10) : "",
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
      const res = await fetch("/api/hs-codes", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save HS Code.");
        return;
      }
      if (editing) {
        setRows((prev) =>
          prev.map((r) => (r.id === editing.id ? { ...r, ...json.hsCode } : r))
        );
      } else {
        setRows((prev) => [json.hsCode, ...prev]);
      }
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleVerify(row: HsCodeRow) {
    const res = await fetch("/api/hs-codes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: row.id,
        action: "VERIFY",
        verificationStatus: "VERIFIED",
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, ...json.hsCode } : r))
      );
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/hs-codes?id=${deleting.id}`, {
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

  const columns: DataTableColumn<HsCodeRow>[] = [
    {
      key: "hsCodeNumber",
      header: "HS Code",
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#102B50]">{r.hsCodeNumber}</p>
          <p className="text-[10px] text-slate-400">{r.hsCodeId}</p>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (r) => (
        <div className="max-w-xs">
          <p className="text-slate-800 line-clamp-2">{r.description}</p>
          <p className="text-[10px] text-slate-500">
            Source: {r.sourceReference}
          </p>
        </div>
      ),
    },
    { key: "jurisdictionCountry", header: "Jurisdiction" },
    {
      key: "importDutyRate",
      header: "Import / Export / VAT",
      render: (r) => (
        <span className="tabular-nums text-[11px]">
          {Number(r.importDutyRate)}% / {Number(r.exportDutyRate)}% / {Number(r.vatRate)}%
        </span>
      ),
    },
    {
      key: "effectiveDate",
      header: "Effective",
      render: (r) => formatDate(r.effectiveDate),
    },
    {
      key: "verificationStatus",
      header: "Verification",
      render: (r) => (
        <div>
          <Badge variant={statusBadgeVariant(r.verificationStatus)}>
            {r.verificationStatus.replace(/_/g, " ")}
          </Badge>
          {r.lastVerifiedDate && (
            <p className="mt-0.5 text-[10px] text-slate-400">
              Verified {formatDate(r.lastVerifiedDate)}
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
          {canApprove && r.verificationStatus !== "VERIFIED" && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => handleVerify(r)}
              title="Mark Verified"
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
        title="HS Code & Customs Tariff Database"
        description="Manually entered and source-verified HS Codes, import/export duties, VAT, permits, and country-specific effective dates."
        actions={
          canCreate ? (
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add HS Code
            </Button>
          ) : null
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search HS number, description, source, permits..."
        exportFilename="gei-hs-codes"
        exportTitle="PT Global Expor Indonesia — Verified HS Code Registry"
        canExport={canExport}
        filterElement={
          <Select
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
            className="h-9 w-48"
          >
            <option value="ALL">All Jurisdictions</option>
            {jurisdictions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </Select>
        }
        emptyState={
          <EmptyState
            icon={FileSpreadsheet}
            title="No HS Codes Recorded"
            description="HS Codes and tariff rates are never fabricated. Enter verified classifications referenced against official Indonesian INSW / BTKI or destination customs tariffs."
            actionLabel={canCreate ? "Add First HS Code" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit HS Code (${editing.hsCodeNumber})` : "Register Verified HS Code"}
            </DialogTitle>
            <DialogDescription>
              Every tariff record must cite an official customs regulatory source reference.
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>HS Code Number *</Label>
                <Input
                  required
                  placeholder="e.g. 0901.11.10"
                  value={form.hsCodeNumber}
                  onChange={(e) => setForm({ ...form, hsCodeNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Classification Level *</Label>
                <Select
                  value={form.classificationLevel}
                  onChange={(e) =>
                    setForm({ ...form, classificationLevel: e.target.value })
                  }
                >
                  <option value="CHAPTER">Chapter (2-digit)</option>
                  <option value="HEADING">Heading (4-digit)</option>
                  <option value="SUBHEADING">Subheading (6-digit)</option>
                  <option value="NATIONAL_TARIFF">National Tariff (8-12 digit)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Country / Customs Jurisdiction *</Label>
                <Input
                  required
                  value={form.jurisdictionCountry}
                  onChange={(e) =>
                    setForm({ ...form, jurisdictionCountry: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Official HS Code Description *</Label>
              <Textarea
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Chapter *</Label>
                <Input
                  required
                  placeholder="09"
                  value={form.chapter}
                  onChange={(e) => setForm({ ...form, chapter: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Heading</Label>
                <Input
                  placeholder="0901"
                  value={form.heading}
                  onChange={(e) => setForm({ ...form, heading: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Subheading</Label>
                <Input
                  placeholder="0901.11"
                  value={form.subheading}
                  onChange={(e) => setForm({ ...form, subheading: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Import Duty (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.importDutyRate}
                  onChange={(e) => setForm({ ...form, importDutyRate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Export Duty (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.exportDutyRate}
                  onChange={(e) => setForm({ ...form, exportDutyRate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>VAT (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.vatRate}
                  onChange={(e) => setForm({ ...form, vatRate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Other Applicable Taxes</Label>
                <Input
                  value={form.otherApplicableTaxes}
                  onChange={(e) =>
                    setForm({ ...form, otherApplicableTaxes: e.target.value })
                  }
                  placeholder="PPh 22, Excise..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Restrictions (Lartas / Quota)</Label>
                <Input
                  value={form.restrictions}
                  onChange={(e) => setForm({ ...form, restrictions: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Required Permits</Label>
                <Input
                  value={form.requiredPermits}
                  onChange={(e) => setForm({ ...form, requiredPermits: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Official Source Reference *</Label>
                <Input
                  required
                  placeholder="e.g. INSW BTKI 2022 / PMK No..."
                  value={form.sourceReference}
                  onChange={(e) => setForm({ ...form, sourceReference: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Regulatory References</Label>
                <Input
                  value={form.regulatoryReferences}
                  onChange={(e) =>
                    setForm({ ...form, regulatoryReferences: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Effective Date</Label>
                <Input
                  type="date"
                  value={form.effectiveDate}
                  onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Expiration Date</Label>
                <Input
                  type="date"
                  value={form.expirationDate}
                  onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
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
                {saving ? "Saving..." : editing ? "Save Changes" : "Save HS Code"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive HS Code"
        description={`Archive HS Code ${deleting?.hsCodeNumber}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
