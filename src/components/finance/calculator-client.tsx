"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Plus, Save, Trash2, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  calculateServiceFees,
  type FeeCalculationMode,
  type FeeLineInput,
  type ServiceLineCategory,
} from "@/lib/finance/calculator";
import { formatCurrency } from "@/lib/utils";

interface ServiceTypeOption {
  id: string;
  code: string;
  name: string;
  category: string;
  description: string | null;
}

interface FeeTemplateOption {
  id: string;
  serviceTypeId: string;
  name: string;
  feeMode: FeeCalculationMode;
  defaultFixedFee: string;
  defaultPercentage: string;
  defaultPerUnitFee: string;
  minimumFee: string;
  maximumFee: string | null;
  defaultTaxRate: string;
  currency: string;
}

interface SavedCalculation {
  id: string;
  calculationCode: string;
  currency: string;
  companyRevenue: string;
  directOperationalCost: string;
  thirdPartyDisbursements: string;
  customerFundsHeld: string;
  taxAmount: string;
  grossProfit: string;
  netProfit: string;
  totalClientCharges: string;
  grossMarginPercent: string;
  serviceType: { name: string };
  client?: { companyName: string } | null;
}

export function CalculatorClient({
  serviceTypes,
  templates,
  savedCalculations,
  clients,
  canConfigureTemplates,
}: {
  serviceTypes: ServiceTypeOption[];
  templates: FeeTemplateOption[];
  savedCalculations: SavedCalculation[];
  clients: Array<{ id: string; label: string }>;
  canConfigureTemplates: boolean;
}) {
  const router = useRouter();
  const [serviceTypeId, setServiceTypeId] = useState(serviceTypes[0]?.id ?? "");
  const [clientId, setClientId] = useState("");
  const [baseValue, setBaseValue] = useState("10000");
  const [quantity, setQuantity] = useState("1");
  const [currency, setCurrency] = useState("USD");
  const [exchangeRate, setExchangeRate] = useState("1");
  const [taxRatePercent, setTaxRatePercent] = useState("11");
  const [notes, setNotes] = useState("");

  const [items, setItems] = useState<FeeLineInput[]>([
    {
      label: "Primary Service Fee",
      itemType: "BILLABLE_SERVICE",
      feeMode: "FIXED",
      rateOrUnit: "0",
      quantity: "1",
      minimumFee: "",
      maximumFee: "",
      isBillable: true,
    },
  ]);

  const [history, setHistory] = useState(savedCalculations);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [tplForm, setTplForm] = useState({
    serviceTypeId: serviceTypes[0]?.id ?? "",
    name: "",
    feeMode: "FIXED" as FeeCalculationMode,
    defaultFixedFee: "0",
    defaultPercentage: "0",
    defaultPerUnitFee: "0",
    minimumFee: "0",
    maximumFee: "",
    defaultTaxRate: "11",
    currency: "USD",
  });

  const liveResult = useMemo(() => {
    try {
      return {
        data: calculateServiceFees({
          baseValue: baseValue || "0",
          quantity: quantity || "1",
          currency,
          exchangeRate: exchangeRate || "1",
          taxRatePercent: taxRatePercent || "0",
          items,
        }),
        error: null as string | null,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : "Invalid calculation input.",
      };
    }
  }, [baseValue, quantity, currency, exchangeRate, taxRatePercent, items]);

  function addLine(itemType: ServiceLineCategory) {
    setItems((prev) => [
      ...prev,
      {
        label:
          itemType === "BILLABLE_SERVICE"
            ? "Service Fee"
            : itemType === "ADDITIONAL_CHARGE"
            ? "Additional Charge"
            : itemType === "OPERATIONAL_COST"
            ? "Direct Operational Cost"
            : itemType === "THIRD_PARTY_DISBURSEMENT"
            ? "Third-Party Disbursement"
            : "Customer Funds Held",
        itemType,
        feeMode: "FIXED",
        rateOrUnit: "0",
        quantity: "1",
        minimumFee: "",
        maximumFee: "",
        isBillable: true,
      },
    ]);
  }

  function applyTemplate(tpl: FeeTemplateOption) {
    const rate =
      tpl.feeMode === "FIXED"
        ? tpl.defaultFixedFee
        : tpl.feeMode === "PERCENTAGE"
        ? tpl.defaultPercentage
        : tpl.defaultPerUnitFee;

    setCurrency(tpl.currency);
    setTaxRatePercent(tpl.defaultTaxRate);
    setItems([
      {
        label: tpl.name,
        itemType: "BILLABLE_SERVICE",
        feeMode: tpl.feeMode,
        rateOrUnit: rate,
        quantity: quantity || "1",
        minimumFee: tpl.minimumFee,
        maximumFee: tpl.maximumFee ?? "",
        isBillable: true,
      },
    ]);
  }

  async function saveCalculation() {
    if (!serviceTypeId || liveResult.error) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/calculator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceTypeId,
          clientId: clientId || null,
          baseValue,
          quantity,
          currency,
          exchangeRate,
          taxRatePercent,
          items,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save calculation.");
        return;
      }
      setHistory((prev) => [json.calculation, ...prev]);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function saveTemplate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/calculator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_TEMPLATE", ...tplForm }),
      });
      if (res.ok) {
        setTplOpen(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const serviceTemplates = templates.filter((t) => t.serviceTypeId === serviceTypeId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Fee Calculator"
        description="Configurable multi-currency fee engine with strict separation of Company Revenue, Direct Costs, Third-Party Disbursements, Customer Funds Held, and Taxes."
        actions={
          canConfigureTemplates ? (
            <Button variant="outline" size="sm" onClick={() => setTplOpen(true)}>
              <Settings2 className="h-4 w-4" />
              Configure Fee Template
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Left: Inputs & Line Items */}
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Deal Parameters &amp; Tax Configuration</CardTitle>
              <CardDescription>
                Rates are never hardcoded; enter or load authorized company fee templates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Service Category *</Label>
                  <Select
                    value={serviceTypeId}
                    onChange={(e) => setServiceTypeId(e.target.value)}
                  >
                    {serviceTypes.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Client (Optional)</Label>
                  <Select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                  >
                    <option value="">-- Standalone Simulation --</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {serviceTemplates.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded bg-slate-50 p-2.5 text-xs">
                  <span className="font-medium text-slate-600">Configured Templates:</span>
                  {serviceTemplates.map((tpl) => (
                    <Button
                      key={tpl.id}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => applyTemplate(tpl)}
                    >
                      {tpl.name}
                    </Button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="space-y-1">
                  <Label>Deal / Goods Value</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={baseValue}
                    onChange={(e) => setBaseValue(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Currency</Label>
                  <Input
                    maxLength={3}
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="space-y-1">
                  <Label>FX Rate (to Base)</Label>
                  <Input
                    type="number"
                    step="any"
                    min="0.000001"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={taxRatePercent}
                    onChange={(e) => setTaxRatePercent(e.target.value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Fee, Cost &amp; Disbursement Line Items</CardTitle>
                <CardDescription>
                  Supports Fixed, Percentage, Per Unit, Quantity-Based, Min/Max caps
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addLine("BILLABLE_SERVICE")}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Service Fee
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addLine("OPERATIONAL_COST")}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Op Cost
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addLine("THIRD_PARTY_DISBURSEMENT")}
                >
                  <Plus className="h-3.5 w-3.5" />
                  3rd-Party
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addLine("CUSTOMER_FUND_HELD")}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Held Fund
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 p-3 sm:grid-cols-12 items-end"
                >
                  <div className="sm:col-span-3 space-y-1">
                    <Label>Line Label</Label>
                    <Input
                      value={item.label}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].label = e.target.value;
                        setItems(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <Label>Classification</Label>
                    <Select
                      value={item.itemType}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].itemType = e.target.value as ServiceLineCategory;
                        setItems(next);
                      }}
                    >
                      <option value="BILLABLE_SERVICE">Billable Service</option>
                      <option value="ADDITIONAL_CHARGE">Additional Charge</option>
                      <option value="OPERATIONAL_COST">Direct Cost</option>
                      <option value="THIRD_PARTY_DISBURSEMENT">3rd-Party Disb.</option>
                      <option value="CUSTOMER_FUND_HELD">Customer Held Fund</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <Label>Fee Mode</Label>
                    <Select
                      value={item.feeMode}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].feeMode = e.target.value as FeeCalculationMode;
                        setItems(next);
                      }}
                    >
                      <option value="FIXED">Fixed</option>
                      <option value="PERCENTAGE">% of Deal</option>
                      <option value="PER_UNIT">Per Unit</option>
                      <option value="QUANTITY_BASED">Qty Based</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <Label>{item.feeMode === "PERCENTAGE" ? "Rate (%)" : "Rate / Amt"}</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      value={item.rateOrUnit}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].rateOrUnit = e.target.value;
                        setItems(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <Label>Min</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      value={item.minimumFee ?? ""}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].minimumFee = e.target.value;
                        setItems(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 space-y-1">
                    <Label>Max</Label>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      value={item.maximumFee ?? ""}
                      onChange={(e) => {
                        const next = [...items];
                        next[idx].maximumFee = e.target.value;
                        setItems(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={items.length <= 1}
                      onClick={() => setItems(items.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-red-700" />
                    </Button>
                  </div>
                </div>
              ))}

              <div className="space-y-1">
                <Label>Calculation Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional commercial notes or quotation reference..."
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Exact Financial Breakdown */}
        <div className="space-y-5">
          <Card className="border-[#102B50]/20">
            <CardHeader className="bg-[#102B50] text-white rounded-t-lg">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                <CardTitle className="text-white">Financial Breakdown</CardTitle>
              </div>
              <CardDescription className="text-slate-300">
                Exact Decimal.js separation of revenue vs pass-through funds
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-xs">
              {(liveResult.error || error) && (
                <div className="rounded border border-red-200 bg-red-50 p-2.5 text-red-800">
                  {liveResult.error || error}
                </div>
              )}

              {liveResult.data && (
                <>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Company Revenue (Fees)</span>
                    <span className="font-semibold tabular-nums text-[#102B50]">
                      {formatCurrency(liveResult.data.companyRevenue, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Direct Operational Costs</span>
                    <span className="tabular-nums text-slate-800">
                      -{formatCurrency(liveResult.data.directOperationalCosts, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Gross Service Profit</span>
                    <span className="font-semibold tabular-nums text-emerald-700">
                      {formatCurrency(liveResult.data.grossProfit, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Gross Margin %</span>
                    <Badge variant="blue">{liveResult.data.grossMarginPercent}%</Badge>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">3rd-Party Disbursements (Excluded)</span>
                    <span className="tabular-nums">
                      {formatCurrency(liveResult.data.thirdPartyDisbursements, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Customer Funds Held (Excluded)</span>
                    <span className="tabular-nums">
                      {formatCurrency(liveResult.data.customerFundsHeld, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-600">Taxes ({taxRatePercent}%)</span>
                    <span className="tabular-nums">
                      {formatCurrency(liveResult.data.taxAmount, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between rounded-md bg-slate-50 p-2.5 text-sm font-semibold text-[#102B50]">
                    <span>Total Client Charges</span>
                    <span className="tabular-nums">
                      {formatCurrency(liveResult.data.totalClientCharges, currency)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    className="w-full mt-2"
                    disabled={saving || Boolean(liveResult.error)}
                    onClick={saveCalculation}
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Calculation Record"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Calculations</CardTitle>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No calculations saved yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {history.slice(0, 6).map((h) => (
                    <div key={h.id} className="py-2 flex justify-between">
                      <div>
                        <p className="font-mono font-medium text-[#102B50]">
                          {h.calculationCode}
                        </p>
                        <p className="text-[11px] text-slate-500">{h.serviceType.name}</p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold">
                          {formatCurrency(h.totalClientCharges, h.currency)}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          Net: {formatCurrency(h.netProfit, h.currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Fee Template Config Modal */}
      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Configure Service Fee Template</DialogTitle>
            <DialogDescription>
              Authorized Administrator / Finance fee presets for rapid quoting.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveTemplate} className="space-y-3">
            <div className="space-y-1">
              <Label>Service Type</Label>
              <Select
                value={tplForm.serviceTypeId}
                onChange={(e) =>
                  setTplForm({ ...tplForm, serviceTypeId: e.target.value })
                }
              >
                {serviceTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Template Name *</Label>
              <Input
                required
                value={tplForm.name}
                onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Fee Mode</Label>
                <Select
                  value={tplForm.feeMode}
                  onChange={(e) =>
                    setTplForm({
                      ...tplForm,
                      feeMode: e.target.value as FeeCalculationMode,
                    })
                  }
                >
                  <option value="FIXED">Fixed</option>
                  <option value="PERCENTAGE">Percentage</option>
                  <option value="PER_UNIT">Per Unit</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Currency</Label>
                <Input
                  maxLength={3}
                  value={tplForm.currency}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, currency: e.target.value.toUpperCase() })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Fixed Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={tplForm.defaultFixedFee}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, defaultFixedFee: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Percentage (%)</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={tplForm.defaultPercentage}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, defaultPercentage: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Minimum Fee</Label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={tplForm.minimumFee}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, minimumFee: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Default Tax (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tplForm.defaultTaxRate}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, defaultTaxRate: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setTplOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Save Template
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
