import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { ProductsClient } from "@/components/master-data/products-client";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const employee = await requireEmployee();
  const [products, hsCodes, suppliers] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      include: {
        category: true,
        primaryHsCode: true,
        supplierProducts: { include: { supplier: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.hsCode.findMany({
      where: { deletedAt: null },
      select: { id: true, hsCodeNumber: true, description: true, jurisdictionCountry: true },
      orderBy: { hsCodeNumber: "asc" },
    }),
    prisma.supplier.findMany({
      where: { deletedAt: null },
      select: { id: true, supplierCode: true, companyName: true },
      orderBy: { companyName: "asc" },
    }),
  ]);

  return (
    <ProductsClient
      initialProducts={serializeData(products)}
      hsCodes={serializeData(hsCodes)}
      suppliers={serializeData(suppliers)}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canDelete={hasPermission(employee, "delete")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
