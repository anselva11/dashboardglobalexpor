import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const employee = await requireEmployee();
  if (!hasPermission(employee, "manage_users")) {
    redirect("/dashboard");
  }

  const settings = await prisma.companySetting.findFirst();

  return (
    <SettingsClient
      initialSettings={serializeData(
        settings ?? {
          companyName: "PT Global Expor Indonesia",
          legalName: "PT Global Expor Indonesia",
          address: null,
          city: null,
          country: "Indonesia",
          phone: null,
          email: null,
          website: null,
          taxId: null,
          nib: null,
          npwp: null,
          defaultCurrency: "USD",
          defaultTaxRate: "11.0000",
          bankDetails: null,
          quotationTermsDefault: null,
          invoiceTermsDefault: null,
          quotationPrefix: "QUO-GEI",
          invoicePrefix: "INV-GEI",
        }
      )}
    />
  );
}
