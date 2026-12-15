import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { TransactionsClient } from "@/components/operations/transactions-client";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const employee = await requireEmployee();
  const [transactions, clients, suppliers, buyers] = await Promise.all([
    prisma.transaction.findMany({
      where: { deletedAt: null },
      include: {
        client: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
        buyer: { select: { companyName: true } },
        product: { select: { name: true } },
        hsCode: { select: { hsCodeNumber: true } },
      },
      orderBy: { transactionDate: "desc" },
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
  ]);

  return (
    <TransactionsClient
      initialTransactions={serializeData(transactions)}
      clients={clients.map((c) => ({ id: c.id, label: `${c.companyName} (${c.clientCode})` }))}
      suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.companyName} (${s.supplierCode})` }))}
      buyers={buyers.map((b) => ({ id: b.id, label: `${b.companyName} (${b.buyerCode})` }))}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canApprove={hasPermission(employee, "approve")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
