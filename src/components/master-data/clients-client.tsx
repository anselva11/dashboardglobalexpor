"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus, Pencil, Trash2 } from "lucide-react";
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

export interface ClientRow {
  id: string;
  clientCode: string;
  companyName: string;
  legalName: string | null;
  country: string;
  businessAddress: string | null;
  contactPerson: string;
  email: string | null;
  phone: string | null;
  taxIdentification: string | null;
  serviceCategory: string | null;
  contractInfo: string | null;
  paymentTerms: string | null;
  clientStatus: string;
  internalNotes: string | null;
  company?: {
    id: string;
    companyCode: string;
    suppliers: Array<{ id: string; supplierCode: string }>;
    buyers: Array<{ id: string; buyerCode: string }>;
  } | null;
}

const EMPTY_FORM = {
  companyName: "",
  legalName: "",
  country: "Indonesia",
  businessAddress: "",
  contactPerson: "",
  email: "",
  phone: "",
  taxIdentification: "",
  serviceCategory: "Undername Export",
  contractInfo: "",
  paymentTerms: "",
  clientStatus: "ACTIVE",
  internalNotes: "",
};

export function ClientsClient({
  initialClients,
  canCreate,
  canEdit,
  canDelete,
  canExport,
}: {
  initialClients: ClientRow[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialClients);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientRow | null>(null);
  const [deleting, setDeleting] = useState<ClientRow | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(row: ClientRow) {
    setEditing(row);
    setForm({
      companyName: row.companyName,
      legalName: row.legalName ?? "",
      country: row.country,
      businessAddress: row.businessAddress ?? "",
      contactPerson: row.contactPerson,
      email: row.email ?? "",
      phone: row.phone ?? "",
      taxIdentification: row.taxIdentification ?? "",
      serviceCategory: row.serviceCategory ?? "",
      contractInfo: row.contractInfo ?? "",
      paymentTerms: row.paymentTerms ?? "",
      clientStatus: row.clientStatus,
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
      const res = await fetch("/api/clients", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save client.");
        return;
      }
      if (editing) {
        setRows((prev) =>
          prev.map((r) => (r.id === editing.id ? { ...r, ...json.client } : r))
        );
      } else {
        setRows((prev) => [json.client, ...prev]);
      }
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
      const res = await fetch(`/api/clients?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<ClientRow>[] = [
    { key: "clientCode", header: "Client ID" },
    {
      key: "companyName",
      header: "Company",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.companyName}</p>
          <p className="text-[11px] text-slate-500">
            {r.legalName || r.country}
            {r.company && (
              <span className="ml-1.5 font-mono text-[10px] text-[#2874C7]">
                [{r.company.companyCode}]
              </span>
            )}
          </p>
        </div>
      ),
    },
    { key: "contactPerson", header: "Contact Person" },
    { key: "serviceCategory", header: "Service Category" },
    { key: "taxIdentification", header: "Tax ID / NPWP" },
    {
      key: "clientStatus",
      header: "Status",
      render: (r) => (
        <Badge variant={statusBadgeVariant(r.clientStatus)}>{r.clientStatus}</Badge>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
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
        title="Service Client Database"
        description="Clients engaging Undername, Brokerage, Sourcing, Documentation, and Logistics services, linked via unified legal Company identities."
        actions={
          canCreate ? (
            <Button onClick={openCreate} size="sm">
              <Plus className="h-4 w-4" />
              Add Client
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search client code, company, tax ID, service..."
        exportFilename="gei-clients"
        exportTitle="PT Global Expor Indonesia — Client Directory"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={Building2}
            title="No Service Clients Registered"
            description="Your Client Database starts empty. Add companies contracting PT Global Expor Indonesia services."
            actionLabel={canCreate ? "Add First Client" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Client (${editing.clientCode})` : "Register New Client"}
            </DialogTitle>
            <DialogDescription>
              Automatically resolves existing Company entities to prevent duplicate legal identities.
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
                <Label>Legal Name</Label>
                <Input
                  value={form.legalName}
                  onChange={(e) => setForm({ ...form, legalName: e.target.value })}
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
              <div className="space-y-1">
                <Label>Tax Identification (NPWP / VAT)</Label>
                <Input
                  value={form.taxIdentification}
                  onChange={(e) => setForm({ ...form, taxIdentification: e.target.value })}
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
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Service Category</Label>
                <Select
                  value={form.serviceCategory}
                  onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}
                >
                  <option value="Undername Export">Undername Export</option>
                  <option value="Undername Import">Undername Import</option>
                  <option value="Export-Import Documentation">Export-Import Documentation</option>
                  <option value="Supplier & Buyer Brokerage">Supplier &amp; Buyer Brokerage</option>
                  <option value="International Sourcing">International Sourcing</option>
                  <option value="Procurement Services">Procurement Services</option>
                  <option value="Freight & Logistics">Freight &amp; Logistics</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Payment Terms</Label>
                <Input
                  value={form.paymentTerms}
                  onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Client Status</Label>
                <Select
                  value={form.clientStatus}
                  onChange={(e) => setForm({ ...form, clientStatus: e.target.value })}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="SUSPENDED">Suspended</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Contract Information</Label>
              <Input
                value={form.contractInfo}
                onChange={(e) => setForm({ ...form, contractInfo: e.target.value })}
              />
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
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Client"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Client Record"
        description={`Archive ${deleting?.companyName}?`}
        confirmLabel="Archive Client"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
