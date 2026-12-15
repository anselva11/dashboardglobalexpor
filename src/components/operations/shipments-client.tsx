"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Ship, Plus, MapPin } from "lucide-react";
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

interface ShipmentRow {
  id: string;
  shipmentCode: string;
  shippingCompany: string | null;
  freightForwarder: string | null;
  vesselName: string | null;
  containerNumber: string | null;
  bookingNumber: string | null;
  billOfLadingNumber: string | null;
  portOfLoading: string;
  portOfDestination: string;
  etd: string | null;
  eta: string | null;
  shipmentStatus: string;
  freightCost: string;
  insuranceCost: string;
  currency: string;
  transaction: { id: string; transactionCode: string };
  milestones: Array<{
    id: string;
    milestoneTitle: string;
    location: string | null;
    status: string;
    occurredAt: string;
  }>;
}

export function ShipmentsClient({
  initialShipments,
  transactions,
  canCreate,
  canEdit,
  canExport,
}: {
  initialShipments: ShipmentRow[];
  transactions: Array<{ id: string; label: string }>;
  canCreate: boolean;
  canEdit: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialShipments);
  const [modalOpen, setModalOpen] = useState(false);
  const [milestoneShipment, setMilestoneShipment] = useState<ShipmentRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    transactionId: "",
    shippingCompany: "",
    freightForwarder: "",
    vesselName: "",
    containerNumber: "",
    bookingNumber: "",
    billOfLadingNumber: "",
    portOfLoading: "",
    portOfDestination: "",
    etd: "",
    eta: "",
    shipmentStatus: "BOOKING_CONFIRMED",
    freightCost: "0",
    insuranceCost: "0",
    currency: "USD",
    internalNotes: "",
  });

  const [milestoneForm, setMilestoneForm] = useState({
    shipmentStatus: "IN_TRANSIT",
    milestoneTitle: "",
    location: "",
    notes: "",
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to create shipment.");
        return;
      }
      setRows((prev) => [json.shipment, ...prev]);
      setModalOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!milestoneShipment) return;
    setSaving(true);
    try {
      const res = await fetch("/api/shipments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: milestoneShipment.id, ...milestoneForm }),
      });
      if (res.ok) {
        setMilestoneShipment(null);
        const reload = await fetch("/api/shipments");
        if (reload.ok) {
          const list = await reload.json();
          setRows(list.shipments);
        }
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<ShipmentRow>[] = [
    {
      key: "shipmentCode",
      header: "Shipment / Txn",
      render: (r) => (
        <div>
          <p className="font-mono font-semibold text-[#102B50]">{r.shipmentCode}</p>
          <p className="text-[10px] text-slate-400">{r.transaction.transactionCode}</p>
        </div>
      ),
    },
    {
      key: "portOfLoading",
      header: "Route (POL -> POD)",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">
            {r.portOfLoading} &rarr; {r.portOfDestination}
          </p>
          <p className="text-[11px] text-slate-500">
            {r.vesselName || "Vessel TBD"} &bull; B/L: {r.billOfLadingNumber || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "etd",
      header: "ETD / ETA",
      render: (r) => (
        <div className="text-[11px]">
          <p>ETD: {formatDate(r.etd)}</p>
          <p>ETA: {formatDate(r.eta)}</p>
        </div>
      ),
    },
    {
      key: "freightCost",
      header: "Freight + Insurance",
      align: "right",
      render: (r) => (
        <div className="tabular-nums text-[11px]">
          <p>Freight: {formatCurrency(r.freightCost, r.currency)}</p>
          <p>Ins: {formatCurrency(r.insuranceCost, r.currency)}</p>
        </div>
      ),
    },
    {
      key: "shipmentStatus",
      header: "Milestone Status",
      render: (r) => (
        <div>
          <Badge variant={statusBadgeVariant(r.shipmentStatus)}>
            {r.shipmentStatus.replace(/_/g, " ")}
          </Badge>
          {r.milestones[0] && (
            <p className="mt-0.5 text-[10px] text-slate-400">
              {r.milestones[0].milestoneTitle}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        canEdit ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setMilestoneShipment(r);
              setMilestoneForm({
                shipmentStatus: r.shipmentStatus,
                milestoneTitle: "",
                location: "",
                notes: "",
              });
            }}
          >
            <MapPin className="h-3.5 w-3.5 text-[#2874C7]" />
            Update Milestone
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipment & Logistics Management"
        description="Coordinate shipping lines, forwarders, vessels, containers, Bills of Lading, and manual milestone logs (no simulated carrier feeds)."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Plus className="h-4 w-4" />
              New Shipment
            </Button>
          ) : null
        }
      />

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search shipment code, vessel, container, B/L..."
        exportFilename="gei-shipments"
        exportTitle="PT Global Expor Indonesia — Shipments"
        canExport={canExport}
        emptyState={
          <EmptyState
            icon={Ship}
            title="No Shipments Scheduled"
            description="Your Shipment & Logistics ledger is empty. Link a shipment schedule to an approved transaction to track manual milestones."
            actionLabel={canCreate ? "Create First Shipment" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      {/* Create Shipment Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Schedule New Shipment</DialogTitle>
            <DialogDescription>
              Status updates are manually verified by Export-Import Operations personnel.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label>Originating Transaction *</Label>
                <Select
                  required
                  value={form.transactionId}
                  onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                >
                  <option value="">-- Select Transaction --</option>
                  {transactions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Shipping Line</Label>
                <Input
                  value={form.shippingCompany}
                  onChange={(e) => setForm({ ...form, shippingCompany: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Freight Forwarder</Label>
                <Input
                  value={form.freightForwarder}
                  onChange={(e) => setForm({ ...form, freightForwarder: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Port of Loading *</Label>
                <Input
                  required
                  value={form.portOfLoading}
                  onChange={(e) => setForm({ ...form, portOfLoading: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Port of Destination *</Label>
                <Input
                  required
                  value={form.portOfDestination}
                  onChange={(e) =>
                    setForm({ ...form, portOfDestination: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Vessel Name</Label>
                <Input
                  value={form.vesselName}
                  onChange={(e) => setForm({ ...form, vesselName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Container Number</Label>
                <Input
                  value={form.containerNumber}
                  onChange={(e) => setForm({ ...form, containerNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Booking Number</Label>
                <Input
                  value={form.bookingNumber}
                  onChange={(e) => setForm({ ...form, bookingNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Bill of Lading (B/L) Number</Label>
                <Input
                  value={form.billOfLadingNumber}
                  onChange={(e) =>
                    setForm({ ...form, billOfLadingNumber: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>ETD</Label>
                <Input
                  type="date"
                  value={form.etd}
                  onChange={(e) => setForm({ ...form, etd: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>ETA</Label>
                <Input
                  type="date"
                  value={form.eta}
                  onChange={(e) => setForm({ ...form, eta: e.target.value })}
                />
              </div>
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
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Create Shipment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Milestone Update Modal */}
      <Dialog
        open={Boolean(milestoneShipment)}
        onOpenChange={(o) => !o && setMilestoneShipment(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Update Milestone ({milestoneShipment?.shipmentCode})
            </DialogTitle>
            <DialogDescription>
              Log verified shipping status and port/customs milestone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMilestone} className="space-y-3">
            <div className="space-y-1">
              <Label>Shipment Status</Label>
              <Select
                value={milestoneForm.shipmentStatus}
                onChange={(e) =>
                  setMilestoneForm({ ...milestoneForm, shipmentStatus: e.target.value })
                }
              >
                <option value="BOOKING_CONFIRMED">Booking Confirmed</option>
                <option value="STUFFING">Stuffing</option>
                <option value="CUSTOMS_CLEARANCE">Customs Clearance</option>
                <option value="DEPARTED">Departed</option>
                <option value="IN_TRANSIT">In Transit</option>
                <option value="ARRIVED_PORT">Arrived at Port</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Milestone Event Title *</Label>
              <Input
                required
                placeholder="e.g. PEB Customs Release / Gate-In Port"
                value={milestoneForm.milestoneTitle}
                onChange={(e) =>
                  setMilestoneForm({ ...milestoneForm, milestoneTitle: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Port / Location</Label>
              <Input
                value={milestoneForm.location}
                onChange={(e) =>
                  setMilestoneForm({ ...milestoneForm, location: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                value={milestoneForm.notes}
                onChange={(e) =>
                  setMilestoneForm({ ...milestoneForm, notes: e.target.value })
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMilestoneShipment(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Record Milestone
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
