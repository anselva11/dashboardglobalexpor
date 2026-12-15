import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { ClientsClient } from "@/components/master-data/clients-client";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const employee = await requireEmployee();
  const clients = await prisma.client.findMany({
    where: { deletedAt: null },
    include: {
      company: {
        include: {
          suppliers: { where: { deletedAt: null }, select: { id: true, supplierCode: true } },
          buyers: { where: { deletedAt: null }, select: { id: true, buyerCode: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <ClientsClient
      initialClients={serializeData(clients)}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canDelete={hasPermission(employee, "delete")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
