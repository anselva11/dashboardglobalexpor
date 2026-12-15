import { prisma } from "@/lib/prisma";
import { hasPermission, requireEmployee } from "@/lib/auth/session";
import { serializeData } from "@/lib/utils";
import { CalculatorClient } from "@/components/finance/calculator-client";

export const dynamic = "force-dynamic";

export default async function CalculatorPage() {
  const employee = await requireEmployee();

  const [serviceTypes, templates, savedCalculations, clients] = await Promise.all([
    prisma.serviceType.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.feeTemplate.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }),
    prisma.feeCalculation.findMany({
      include: { serviceType: true, client: { select: { companyName: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.client.findMany({
      where: { deletedAt: null },
      select: { id: true, companyName: true, clientCode: true },
    }),
  ]);

  return (
    <CalculatorClient
      serviceTypes={serializeData(serviceTypes)}
      templates={serializeData(templates)}
      savedCalculations={serializeData(savedCalculations)}
      clients={clients.map((c) => ({ id: c.id, label: `${c.companyName} (${c.clientCode})` }))}
      canConfigureTemplates={
        hasPermission(employee, "manage_users") ||
        hasPermission(employee, "manage_financial_data")
      }
    />
  );
}
