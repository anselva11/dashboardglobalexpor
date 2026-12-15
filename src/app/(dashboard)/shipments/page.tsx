import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { ShipmentsClient } from "@/components/operations/shipments-client";

export const dynamic = "force-dynamic";

export default async function ShipmentsPage() {
  const employee = await requireEmployee();
  const [shipments, transactions] = await Promise.all([
    prisma.shipment.findMany({
      where: { deletedAt: null },
      include: {
        transaction: { select: { id: true, transactionCode: true } },
        milestones: { orderBy: { occurredAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transaction.findMany({
      where: { deletedAt: null },
      select: { id: true, transactionCode: true, transactionType: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <ShipmentsClient
      initialShipments={serializeData(shipments)}
      transactions={transactions.map((t) => ({
        id: t.id,
        label: `${t.transactionCode} (${t.transactionType.replace(/_/g, " ")})`,
      }))}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
