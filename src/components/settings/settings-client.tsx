"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings, Download, Save, CheckCircle2, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

interface CompanySettingsRow {
  companyName: string;
  legalName: string;
  address: string | null;
  city: string | null;
  country: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  taxId: string | null;
  nib: string | null;
  npwp: string | null;
  defaultCurrency: string;
  defaultTaxRate: string;
  bankDetails: string | null;
  quotationTermsDefault: string | null;
  invoiceTermsDefault: string | null;
  quotationPrefix: string;
  invoicePrefix: string;
}

export function SettingsClient({ initialSettings }: { initialSettings: CompanySettingsRow }) {
  const router = useRouter();
  const [form, setForm] = useState({
    companyName: initialSettings.companyName,
    legalName: initialSettings.legalName,
    address: initialSettings.address ?? "",
    city: initialSettings.city ?? "",
    country: initialSettings.country,
    phone: initialSettings.phone ?? "",
    email: initialSettings.email ?? "",
    website: initialSettings.website ?? "",
    taxId: initialSettings.taxId ?? "",
    nib: initialSettings.nib ?? "",
    npwp: initialSettings.npwp ?? "",
    defaultCurrency: initialSettings.defaultCurrency,
    defaultTaxRate: initialSettings.defaultTaxRate,
    bankDetails: initialSettings.bankDetails ?? "",
    quotationTermsDefault: initialSettings.quotationTermsDefault ?? "",
    invoiceTermsDefault: initialSettings.invoiceTermsDefault ?? "",
    quotationPrefix: initialSettings.quotationPrefix,
    invoicePrefix: initialSettings.invoicePrefix,
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, text: json.error || "Failed to save settings." });
        return;
      }
      setStatus({ ok: true, text: "System settings saved successfully." });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function downloadBackup() {
    const res = await fetch("/api/settings?backup=1");
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gei-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings & Backup"
        description="Configure PT Global Expor Indonesia corporate profile, tax & currency defaults, quotation/invoice templates, and database backup exports."
        actions={
          <Button type="button" variant="outline" size="sm" onClick={downloadBackup}>
            <Download className="h-4 w-4" />
            Export JSON Backup
          </Button>
        }
      />

      {status && (
        <div
          className={`flex items-center gap-2 rounded-md border p-3 text-xs ${
            status.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#102B50]" />
              <CardTitle>Company Profile &amp; Legal Identity</CardTitle>
            </div>
            <CardDescription>
              Displayed on official Quotations, Invoices, and PDF Reports.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Company Name *</Label>
              <Input
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Legal Name *</Label>
              <Input
                required
                value={form.legalName}
                onChange={(e) => setForm({ ...form, legalName: e.target.value })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Registered Office Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>City</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Country</Label>
              <Input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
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
              <Label>Corporate Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Currency, Tax &amp; Document Templates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Default Currency</Label>
                <Input
                  maxLength={3}
                  value={form.defaultCurrency}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      defaultCurrency: e.target.value.toUpperCase(),
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default VAT / Tax (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.defaultTaxRate}
                  onChange={(e) =>
                    setForm({ ...form, defaultTaxRate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Quotation Prefix</Label>
                <Input
                  value={form.quotationPrefix}
                  onChange={(e) =>
                    setForm({ ...form, quotationPrefix: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Invoice Prefix</Label>
                <Input
                  value={form.invoicePrefix}
                  onChange={(e) =>
                    setForm({ ...form, invoicePrefix: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Official Corporate Bank Remittance Details</Label>
              <Textarea
                value={form.bankDetails}
                onChange={(e) => setForm({ ...form, bankDetails: e.target.value })}
                placeholder="Bank Name, Account Name, Account Number, SWIFT Code..."
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Default Quotation Payment Terms</Label>
                <Textarea
                  value={form.quotationTermsDefault}
                  onChange={(e) =>
                    setForm({ ...form, quotationTermsDefault: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Invoice Payment Terms</Label>
                <Textarea
                  value={form.invoiceTermsDefault}
                  onChange={(e) =>
                    setForm({ ...form, invoiceTermsDefault: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save System Settings"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
