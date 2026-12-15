import Link from "next/link";
import { GitCompare, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireEmployee } from "@/lib/auth/session";
import { computeSupplierBuyerMatches } from "@/lib/matching";
import { formatCurrency, formatNumber, serializeData } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, statusBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function MatchingPage() {
  await requireEmployee();

  const [suppliers, buyers] = await Promise.all([
    prisma.supplier.findMany({
      where: { deletedAt: null },
      include: {
        supplierProducts: {
          include: {
            product: {
              include: { primaryHsCode: true },
            },
          },
        },
      },
    }),
    prisma.buyer.findMany({
      where: { deletedAt: null },
    }),
  ]);

  const matches = computeSupplierBuyerMatches(
    serializeData(suppliers),
    serializeData(buyers)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier & Buyer Matching Engine"
        description="Deterministic matching computed exclusively from verified Supplier capabilities and Buyer requirements in the database."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/suppliers">
                <Plus className="h-3.5 w-3.5" />
                Add Supplier
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/buyers">
                <Plus className="h-3.5 w-3.5" />
                Add Buyer
              </Link>
            </Button>
          </>
        }
      />

      {suppliers.length === 0 || buyers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#102B50]/5 text-[#102B50]">
            <GitCompare className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-[#102B50]">
            Awaiting Real Supplier &amp; Buyer Records
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Currently {suppliers.length} supplier(s) and {buyers.length} buyer(s) are
            registered. The matching engine never fabricates capabilities or demand.
            Add both suppliers and buyers to view live compatibility matches.
          </p>
        </div>
      ) : matches.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-xs text-slate-500">
            No matching pairs met the minimum compatibility threshold across {suppliers.length} supplier(s) and {buyers.length} buyer(s). Ensure product names, specifications, or Incoterms are populated.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {matches.map((m) => (
            <Card key={m.id}>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>
                    {m.supplierName} &harr; {m.buyerName}
                  </CardTitle>
                  <CardDescription>
                    {m.supplierCode} ({m.supplierCountry}) &bull; {m.buyerCode} ({m.buyerCountry})
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={statusBadgeVariant(m.supplierVerification)}>
                    {m.supplierVerification}
                  </Badge>
                  <Badge variant="navy">Match Score: {m.score}%</Badge>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 text-xs md:grid-cols-3">
                <div>
                  <p className="font-semibold text-slate-700">Price &amp; MOQ Comparison</p>
                  <p className="mt-1">
                    Supplier Unit:{" "}
                    {m.supplierPrice
                      ? formatCurrency(m.supplierPrice, m.supplierCurrency)
                      : "N/A"}{" "}
                    (MOQ: {m.supplierMoq ? formatNumber(m.supplierMoq, 0) : "N/A"})
                  </p>
                  <p>
                    Buyer Target:{" "}
                    {m.buyerTargetPrice
                      ? formatCurrency(m.buyerTargetPrice, m.buyerCurrency)
                      : "N/A"}{" "}
                    (Qty: {m.buyerQty ? formatNumber(m.buyerQty, 0) : "N/A"})
                  </p>
                  <p className="mt-1 font-medium text-[#2874C7]">{m.priceSpreadNote}</p>
                </div>
                <div className="md:col-span-2">
                  <p className="font-semibold text-slate-700">Match Explanation</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-600">
                    {m.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
