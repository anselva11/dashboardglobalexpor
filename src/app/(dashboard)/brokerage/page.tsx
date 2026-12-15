import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { BrokerageClient } from "@/components/operations/brokerage-client";

export const dynamic = "force-dynamic";

export default async function BrokeragePage() {
  const employee = await requireEmployee();

  const [projects, suppliers, buyers, products, hsCodes] = await Promise.all([
    prisma.brokerageProject.findMany({
      where: { deletedAt: null },
      include: {
        supplier: { select: { companyName: true } },
        buyer: { select: { companyName: true } },
        product: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.supplier.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, supplierCode: true },
    }),
    prisma.buyer.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, buyerCode: true },
    }),
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, productCode: true },
    }),
    prisma.hsCode.findMany({
      where: { deletedAt: null },
      select: { id: true, hsCodeNumber: true, jurisdictionCountry: true },
    }),
  ]);

  return (
    <BrokerageClient
      initialProjects={serializeData(projects)}
      suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.companyName} (${s.supplierCode})` }))}
      buyers={buyers.map((b) => ({ id: b.id, label: `${b.companyName} (${b.buyerCode})` }))}
      products={products.map((p) => ({ id: p.id, label: `${p.name} (${p.productCode})` }))}
      hsCodes={hsCodes.map((h) => ({ id: h.id, label: `${h.hsCodeNumber} (${h.jurisdictionCountry})` }))}
      canCreate={hasPermission(employee, "create")}
      canDelete={hasPermission(employee, "delete")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
