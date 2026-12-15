import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { BuyersClient } from "@/components/master-data/buyers-client";

export const dynamic = "force-dynamic";

export default async function BuyersPage() {
  const employee = await requireEmployee();
  const buyers = await prisma.buyer.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  return (
    <BuyersClient
      initialBuyers={serializeData(buyers)}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canDelete={hasPermission(employee, "delete")}
      canApprove={hasPermission(employee, "approve")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
