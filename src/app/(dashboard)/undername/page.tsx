import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { UndernameClient } from "@/components/operations/undername-client";

export const dynamic = "force-dynamic";

export default async function UndernamePage() {
  const employee = await requireEmployee();

  const [projects, clients, suppliers, buyers, products, hsCodes] = await Promise.all([
    prisma.undernameProject.findMany({
      where: { deletedAt: null },
      include: {
        client: { select: { companyName: true } },
        hsCode: { select: { hsCodeNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.client.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, clientCode: true },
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
    <UndernameClient
      initialProjects={serializeData(projects)}
      clients={clients.map((c) => ({ id: c.id, label: `${c.companyName} (${c.clientCode})` }))}
      suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.companyName} (${s.supplierCode})` }))}
      buyers={buyers.map((b) => ({ id: b.id, label: `${b.companyName} (${b.buyerCode})` }))}
      products={products.map((p) => ({ id: p.id, label: `${p.name} (${p.productCode})` }))}
      hsCodes={hsCodes.map((h) => ({ id: h.id, label: `${h.hsCodeNumber} (${h.jurisdictionCountry})` }))}
      canCreate={hasPermission(employee, "create")}
      canApprove={hasPermission(employee, "approve")}
      canDelete={hasPermission(employee, "delete")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
