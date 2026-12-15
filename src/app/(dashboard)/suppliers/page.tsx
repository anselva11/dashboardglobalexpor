import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { SuppliersClient } from "@/components/master-data/suppliers-client";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const employee = await requireEmployee();
  const canSeeBanking =
    hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");

  const suppliers = await prisma.supplier.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "desc" },
  });

  const sanitized = suppliers.map((s) =>
    canSeeBanking
      ? s
      : {
          ...s,
          bankName: null,
          bankBranch: null,
          bankAccountNumber: null,
          bankAccountHolder: null,
          swiftCode: null,
          npwp: s.npwp ? "Restricted" : null,
        }
  );

  return (
    <SuppliersClient
      initialSuppliers={serializeData(sanitized)}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canDelete={hasPermission(employee, "delete")}
      canApprove={hasPermission(employee, "approve")}
      canExport={hasPermission(employee, "export")}
      canSeeBanking={canSeeBanking}
    />
  );
}
