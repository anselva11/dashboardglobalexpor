"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Plus, CheckCircle2 } from "lucide-react";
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
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";

interface TransactionRow {
  id: string;
  transactionCode: string;
  transactionDate: string;
  transactionType: string;
  currency: string;
  revenue: string;
  operationalCost: string;
  grossProfit: string;
  netProfit: string;
  approvalStatus: string;
  transactionStatus: string;
  paymentStatus: string;
  shipmentStatus: string;
  client?: { companyName: string } | null;
  supplier?: { companyName: string } | null;
  buyer?: { companyName: string } | null;
  product?: { name: string } | null;
  hsCode?: { hsCodeNumber: string } | null;
}

export function TransactionsClient({
  initialTransactions,
  clients,
  suppliers,
  buyers,
  canCreate,
  canEdit,
  canApprove,
  canExport,
}: {
  initialTransactions: TransactionRow[];
  clients: Array<{ id: string; label: string }>;
  suppliers: Array<{ id: string; label: string }>;
  buyers: Array<{ id: string; label: string }>;
  canCreate: boolean;
  canEdit: boolean;
  canApprove: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialTransactions);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    transactionType: "EXPORT_TRADING",
    clientId: "",
    supplierId: "",
    buyerId: "",
    currency: "USD",
    revenue: "0",
    operationalCost: "0",
    contractReference: "",
    notes: "",
  });

  const filtered = useMemo(() => {
    if (typeFilter === "ALL") return rows;
    return rows.filter((r) => r.transactionType === typeFilter);
  }, [rows, typeFilter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setModalOpen(false);
        const reload = await fetch("/api/transactions");
        if (reload.ok) {
          const list = await reload.json();
          setRows(list.transactions);
        }
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, payload: { action?: string; transactionStatus?: string }) {
    const res = await fetch("/api/transactions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    if (res.ok) {
      const reload = await fetch("/api/transactions");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.transactions);
      }
      router.refresh();
    }
  }

  const columns: DataTableColumn<TransactionRow>[] = [
    {
      key: "transactionCode",
      header: "Transaction ID",
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#102B50]">{r.transactionCode}</p>
          <p className="text-[10px] text-slate-400">{formatDate(r.transactionDate)}</p>
        </div>
      ),
    },
    {
      key: "transactionType",
      header: "Sector / Type",
      render: (r) => (
        <Badge variant="navy">{r.transactionType.replace(/_/g, " ")}</Badge>
      ),
    },
    {
      key: "parties",
      header: "Client / Supplier / Buyer",
      render: (r) => (
        <div className="text-[11px]">
          {r.client && <p>Client: {r.client.companyName}</p>}
          {r.supplier && <p>Supplier: {r.supplier.companyName}</p>}
          {r.buyer && <p>Buyer: {r.buyer.companyName}</p>}
          {!r.client && !r.supplier && !r.buyer && "—"}
        </div>
      ),
    },
    {
      key: "revenue",
      header: "Revenue / Profit",
      align: "right",
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-medium">{formatCurrency(r.revenue, r.currency)}</p>
          <p className="text-[11px] text-emerald-700">
            Net: {formatCurrency(r.netProfit, r.currency)}
          </p>
        </div>
      ),
    },
    {
      key: "transactionStatus",
      header: "Workflow Status",
      render: (r) => (
        <div className="space-y-1">
          <Badge variant={statusBadgeVariant(r.transactionStatus)}>
            {r.transactionStatus.replace(/_/g, " ")}
          </Badge>
          {canEdit && (
            <Select
              value={r.transactionStatus}
              onChange={(e) =>
                updateStatus(r.id, { transactionStatus: e.target.value })
              }
              className="h-7 text-[11px] w-36"
            >
              <option value="DRAFT">Draft</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="PENDING_COMPLIANCE">Pending Compliance</option>
              <option value="APPROVED">Approved</option>
              <option value="EXECUTING">Executing</option>
              <option value="COMPLETED">Completed</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          )}
        </div>
      ),
    },
    {
      key: "_actions",
      header: "Approval",
      align: "right",
      render: (r) =>
        canApprove && r.approvalStatus !== "APPROVED" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => updateStatus(r.id, { action: "APPROVE" })}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
            Approve
          </Button>
        ) : (
          <Badge variant={statusBadgeVariant(r.approvalStatus)}>
            {r.approvalStatus}
          </Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Unified Transaction Management"
        description="Centralized ledger connecting Trading, Undername, Brokerage, Sourcing, Quotations, Invoices, Shipments, and Financial Approvals."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Transaction
            </Button>
          ) : null
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search transaction code, client, supplier, buyer..."
        exportFilename="gei-transactions"
        exportTitle="PT Global Expor Indonesia — Unified Transactions"
        canExport={canExport}
        filterElement={
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 w-52"
          >
            <option value="ALL">All Transaction Types</option>
            <option value="EXPORT_TRADING">Export Trading</option>
            <option value="IMPORT_TRADING">Import Trading</option>
            <option value="UNDERNAME_EXPORT">Undername Export</option>
            <option value="UNDERNAME_IMPORT">Undername Import</option>
            <option value="SUPPLIER_BROKERAGE">Supplier Brokerage</option>
            <option value="BUYER_BROKERAGE">Buyer Brokerage</option>
            <option value="SOURCING">Sourcing</option>
            <option value="PROCUREMENT">Procurement</option>
            <option value="OTHER_SERVICE">Other Services</option>
          </Select>
        }
        emptyState={
          <EmptyState
            icon={Briefcase}
            title="No Transactions Recorded"
            description="Your unified transaction ledger is empty. Transactions are created directly or automatically via Trading, Undername, Brokerage, Sourcing, or Approved Quotations."
            actionLabel={canCreate ? "Create Transaction" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Create Unified Transaction</DialogTitle>
            <DialogDescription>
              Direct entry for procurement, freight coordination, or custom service transactions.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label>Transaction Type</Label>
              <Select
                value={form.transactionType}
                onChange={(e) =>
                  setForm({ ...form, transactionType: e.target.value })
                }
              >
                <option value="EXPORT_TRADING">Export Trading</option>
                <option value="IMPORT_TRADING">Import Trading</option>
                <option value="PROCUREMENT">Procurement Services</option>
                <option value="FREIGHT_COORDINATION">Freight &amp; Logistics Coordination</option>
                <option value="OTHER_SERVICE">Other Services</option>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Client</Label>
                <Select
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                >
                  <option value="">-- Optional --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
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
            </div>
            <div className="grid grid-cols-3 gap-3">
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
                <Label>Revenue</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.revenue}
                  onChange={(e) => setForm({ ...form, revenue: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Operational Cost</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={form.operationalCost}
                  onChange={(e) =>
                    setForm({ ...form, operationalCost: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Create Transaction
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
