import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
import { calculateServiceFees, type ServiceFeeCalculatorInput } from "@/lib/finance/calculator";
import { generateReferenceCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/audit";

function apiError(err: unknown) {
  const message = err instanceof Error ? err.message : "Operation failed.";
  const status = message.startsWith("UNAUTHORIZED")
    ? 401
    : message.startsWith("FORBIDDEN")
    ? 403
    : 400;
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    await requireApiEmployee("view");
    const [serviceTypes, templates, calculations] = await Promise.all([
      prisma.serviceType.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.feeTemplate.findMany({
        where: { isActive: true },
        include: { serviceType: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.feeCalculation.findMany({
        include: {
          serviceType: true,
          client: { select: { companyName: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({ serviceTypes, templates, calculations });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();

    if (body.action === "SAVE_TEMPLATE") {
      if (!hasPermission(actor, "manage_users") && !hasPermission(actor, "manage_financial_data")) {
        return NextResponse.json(
          { error: "Authorized Administrator or Finance permission required to configure fee templates." },
          { status: 403 }
        );
      }

      const tpl = await prisma.feeTemplate.create({
        data: {
          serviceTypeId: body.serviceTypeId,
          name: body.name,
          feeMode: body.feeMode,
          defaultFixedFee: body.defaultFixedFee ?? 0,
          defaultPercentage: body.defaultPercentage ?? 0,
          defaultPerUnitFee: body.defaultPerUnitFee ?? 0,
          minimumFee: body.minimumFee ?? 0,
          maximumFee: body.maximumFee ? body.maximumFee : null,
          defaultTaxRate: body.defaultTaxRate ?? 0,
          currency: (body.currency || "USD").toUpperCase(),
        },
      });

      await recordAuditLog({
        userId: actor.id,
        action: "FEE_TEMPLATE_CREATED",
        entityType: "FEE_TEMPLATE",
        entityId: tpl.id,
        summary: `Configured fee template '${tpl.name}' (${tpl.feeMode}).`,
      });

      return NextResponse.json({ template: tpl }, { status: 201 });
    }

    const input: ServiceFeeCalculatorInput = {
      baseValue: body.baseValue ?? 0,
      quantity: body.quantity ?? 1,
      currency: body.currency ?? "USD",
      exchangeRate: body.exchangeRate ?? 1,
      taxRatePercent: body.taxRatePercent ?? 0,
      items: body.items ?? [],
    };

    const computed = calculateServiceFees(input);

    const saved = await prisma.feeCalculation.create({
      data: {
        calculationCode: generateReferenceCode("FEE"),
        serviceTypeId: body.serviceTypeId,
        transactionId: body.transactionId || null,
        clientId: body.clientId || null,
        baseValue: computed.baseValue,
        quantity: computed.quantity,
        currency: computed.currency,
        exchangeRate: computed.exchangeRate,
        companyRevenue: computed.companyRevenue,
        directOperationalCost: computed.directOperationalCosts,
        thirdPartyDisbursements: computed.thirdPartyDisbursements,
        customerFundsHeld: computed.customerFundsHeld,
        taxAmount: computed.taxAmount,
        grossProfit: computed.grossProfit,
        netProfit: computed.netProfit,
        totalClientCharges: computed.totalClientCharges,
        grossMarginPercent: computed.grossMarginPercent,
        notes: body.notes || null,
        items: {
          create: computed.lineResults.map((line) => ({
            label: line.label,
            itemType: line.itemType,
            feeMode: line.feeMode,
            rateOrUnit: line.rateOrUnit,
            quantity: line.quantity,
            amount: line.amount,
            currency: computed.currency,
            isBillable: line.isBillable,
          })),
        },
      },
      include: { serviceType: true, items: true },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "FEE_CALCULATION_SAVED",
      entityType: "FEE_CALCULATION",
      entityId: saved.id,
      summary: `Saved fee calculation ${saved.calculationCode}: Revenue ${computed.currency} ${computed.companyRevenue}, Net Profit ${computed.netProfit}.`,
    });

    return NextResponse.json({ calculation: saved, computed }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}
