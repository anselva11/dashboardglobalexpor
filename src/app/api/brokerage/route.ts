import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { brokerageProjectSchema } from "@/lib/validators/operations";
import { calculateBrokerageCommission } from "@/lib/finance/calculator";
import { generateReferenceCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/audit";

function apiError(err: unknown) {
  const message = err instanceof Error ? err.message : "Operation failed.";
  const status = message.startsWith("UNAUTHORIZED")
    ? 401
    : message.startsWith("FORBIDDEN")
    ? 403
    : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    await requireApiEmployee("view");
    const projects = await prisma.brokerageProject.findMany({
      where: { deletedAt: null },
      include: {
        supplier: { select: { id: true, companyName: true } },
        buyer: { select: { id: true, companyName: true } },
        product: { select: { id: true, name: true } },
        transaction: { select: { id: true, transactionCode: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ projects });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = brokerageProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid brokerage deal." },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Prevent duplicate commission records for same supplier + buyer + product + contract
    if (d.supplierId && d.buyerId && d.contractReference) {
      const duplicate = await prisma.brokerageProject.findFirst({
        where: {
          deletedAt: null,
          supplierId: d.supplierId,
          buyerId: d.buyerId,
          productId: d.productId || null,
          contractReference: d.contractReference,
        },
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error: `Duplicate commission record prevented: ${duplicate.brokerageCode} already covers this supplier/buyer/contract.`,
          },
          { status: 409 }
        );
      }
    }

    const { calculatedCommission } = calculateBrokerageCommission({
      dealValue: d.dealValue,
      commissionModel: d.commissionModel,
      commissionRate: d.commissionRate,
      fixedCommission: d.fixedCommission,
      retainerFee: d.retainerFee,
    });

    const txnType = d.opportunitySource.toLowerCase().includes("buyer")
      ? "BUYER_BROKERAGE"
      : "SUPPLIER_BROKERAGE";

    const result = await prisma.$transaction(async (tx) => {
      const txn = await tx.transaction.create({
        data: {
          transactionCode: generateReferenceCode("TXN"),
          transactionType: txnType,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          currency: d.currency.toUpperCase(),
          contractReference: d.contractReference || null,
          revenue: calculatedCommission,
          grossProfit: calculatedCommission,
          netProfit: calculatedCommission,
          createdById: actor.id,
          notes: d.notes || null,
        },
      });

      const project = await tx.brokerageProject.create({
        data: {
          brokerageCode: generateReferenceCode("BRK"),
          transactionId: txn.id,
          opportunitySource: d.opportunitySource,
          dealTitle: d.dealTitle,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          buyerRequirementId: d.buyerRequirementId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          dealValue: d.dealValue,
          currency: d.currency.toUpperCase(),
          commissionModel: d.commissionModel,
          commissionRate: d.commissionRate,
          fixedCommission: d.fixedCommission,
          retainerFee: d.retainerFee,
          calculatedCommission,
          brokerageAgreementRef: d.brokerageAgreementRef || null,
          commissionAgreementRef: d.commissionAgreementRef || null,
          dealStatus: d.dealStatus,
          contractReference: d.contractReference || null,
          notes: d.notes || null,
        },
      });

      return { txn, project };
    });

    await recordAuditLog({
      userId: actor.id,
      action: "BROKERAGE_CREATED",
      entityType: "BROKERAGE_PROJECT",
      entityId: result.project.id,
      summary: `Created brokerage project ${result.project.brokerageCode} (${d.commissionModel}), commission ${d.currency} ${calculatedCommission}.`,
    });

    return NextResponse.json({ project: result.project }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireApiEmployee("delete");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Brokerage ID is required." }, { status: 400 });
    }
    const existing = await prisma.brokerageProject.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Brokerage project not found." }, { status: 404 });
    }
    await prisma.$transaction([
      prisma.brokerageProject.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.transaction.update({
        where: { id: existing.transactionId },
        data: { deletedAt: new Date() },
      }),
    ]);
    await recordAuditLog({
      userId: actor.id,
      action: "BROKERAGE_DELETED",
      entityType: "BROKERAGE_PROJECT",
      entityId: id,
      summary: `Soft-deleted brokerage project ${existing.brokerageCode}.`,
    });
    return NextResponse.json({ message: "Brokerage project archived." });
  } catch (err) {
    return apiError(err);
  }
}
