import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { HsCodesClient } from "@/components/master-data/hs-codes-client";

export const dynamic = "force-dynamic";

export default async function HsCodesPage() {
  const employee = await requireEmployee();
  const hsCodes = await prisma.hsCode.findMany({
    where: { deletedAt: null },
    orderBy: [{ hsCodeNumber: "asc" }, { jurisdictionCountry: "asc" }],
  });

  return (
    <HsCodesClient
      initialHsCodes={serializeData(hsCodes)}
      canCreate={hasPermission(employee, "create")}
      canEdit={hasPermission(employee, "edit")}
      canDelete={hasPermission(employee, "delete")}
      canApprove={hasPermission(employee, "approve")}
      canExport={hasPermission(employee, "export")}
    />
  );
}
