import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { DocumentsClient } from "@/components/documents/documents-client";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const employee = await requireEmployee();

  const docs = await prisma.document.findMany({
    where: { deletedAt: null },
    include: { uploadedBy: { select: { fullName: true } } },
    orderBy: { createdAt: "desc" },
  });

  const visible = docs.filter((d) => {
    if (d.accessLevel === "RESTRICTED_FINANCE") {
      return hasPermission(employee, "manage_financial_data") || hasRole(employee, "super_admin");
    }
    if (d.accessLevel === "MANAGEMENT_ONLY") {
      return hasRole(employee, "director") || hasRole(employee, "super_admin");
    }
    return true;
  });

  return (
    <DocumentsClient
      initialDocs={serializeData(visible)}
      canCreate={hasPermission(employee, "create")}
      canDelete={hasPermission(employee, "delete")}
    />
  );
}
