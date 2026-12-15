import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
import { undernameProjectSchema } from "@/lib/validators/operations";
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
    const projects = await prisma.undernameProject.findMany({
      where: { deletedAt: null },
      include: {
        client: { select: { id: true, companyName: true } },
        supplier: { select: { id: true, companyName: true } },
        buyer: { select: { id: true, companyName: true } },
        product: { select: { id: true, name: true } },
        hsCode: { select: { id: true, hsCodeNumber: true } },
        transaction: { select: { id: true, transactionCode: true, transactionStatus: true } },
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
    const parsed = undernameProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid undername project." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    // Company service revenue = undernameFee + documentationFee + additionalServiceFee
    // Third-party disbursements are tracked separately and excluded from company revenue.
    const serviceRevenue = new Decimal(d.undernameFee)
      .plus(d.documentationFee)
      .plus(d.additionalServiceFee);
    const totalPassThrough = new Decimal(d.freightCost)
      .plus(d.insuranceCost)
      .plus(d.customsCost)
      .plus(d.thirdPartyDisbursements);
    const totalClientCharges = serviceRevenue.plus(totalPassThrough);
    const grossServiceMargin = serviceRevenue.minus(d.actualOperationalCost);

    const txnType =
      d.serviceType === "UNDERNAME_IMPORT" ||
      d.serviceType === "IMPORTER_OF_RECORD" ||
      d.serviceType === "IMPORT_DOCUMENTATION"
        ? "UNDERNAME_IMPORT"
        : "UNDERNAME_EXPORT";

    const result = await prisma.$transaction(async (tx) => {
      const txn = await tx.transaction.create({
        data: {
          transactionCode: generateReferenceCode("TXN"),
          transactionType: txnType,
          clientId: d.clientId,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          quantity: d.quantity,
          currency: d.currency.toUpperCase(),
          contractReference: d.contractReference || null,
          operationalCost: new Decimal(d.actualOperationalCost).toFixed(2),
          thirdPartyDisbursement: totalPassThrough.toFixed(2),
          revenue: serviceRevenue.toFixed(2),
          grossProfit: grossServiceMargin.toFixed(2),
          netProfit: grossServiceMargin.toFixed(2),
          transactionStatus: "PENDING_COMPLIANCE",
          createdById: actor.id,
          notes: d.notes || null,
        },
      });

      const project = await tx.undernameProject.create({
        data: {
          undernameCode: generateReferenceCode("UND"),
          transactionId: txn.id,
          serviceType: d.serviceType,
          clientId: d.clientId,
          actualOwnerName: d.actualOwnerName,
          actualOwnerTaxId: d.actualOwnerTaxId || null,
          contractingCompany: d.contractingCompany,
          exporterOrImporterOfRecord: d.exporterOrImporterOfRecord,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          quantity: d.quantity,
          goodsValue: d.goodsValue,
          currency: d.currency.toUpperCase(),
          incoterms: d.incoterms || null,
          portOfLoading: d.portOfLoading || null,
          portOfDestination: d.portOfDestination || null,
          freightCost: d.freightCost,
          insuranceCost: d.insuranceCost,
          customsCost: d.customsCost,
          undernameFee: d.undernameFee,
          documentationFee: d.documentationFee,
          additionalServiceFee: d.additionalServiceFee,
          thirdPartyDisbursements: totalPassThrough.toFixed(2),
          actualOperationalCost: d.actualOperationalCost,
          totalClientCharges: totalClientCharges.toFixed(2),
          grossServiceMargin: grossServiceMargin.toFixed(2),
          complianceReviewStatus: "PENDING_REVIEW",
          legalAuthorizationRef: d.legalAuthorizationRef,
          contractReference: d.contractReference || null,
          notes: d.notes || null,
        },
      });

      return { txn, project };
    });

    await recordAuditLog({
      userId: actor.id,
      action: "UNDERNAME_PROJECT_CREATED",
      entityType: "UNDERNAME_PROJECT",
      entityId: result.project.id,
      summary: `Created Undername project ${result.project.undernameCode} pending compliance review (Owner: ${d.actualOwnerName}).`,
    });

    return NextResponse.json({ project: result.project }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("approve");
    if (!hasPermission(actor, "approve")) {
      return NextResponse.json(
        { error: "Approve permission required for Undername compliance authorization." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, complianceReviewStatus, complianceNotes } = body as {
      id: string;
      complianceReviewStatus: "COMPLIANT_APPROVED" | "NON_COMPLIANT_REJECTED";
      complianceNotes?: string;
    };

    const existing = await prisma.undernameProject.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Undername project not found." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const proj = await tx.undernameProject.update({
        where: { id },
        data: {
          complianceReviewStatus,
          complianceReviewedAt: new Date(),
          complianceNotes: complianceNotes || null,
        },
      });

      await tx.transaction.update({
        where: { id: existing.transactionId },
        data: {
          approvalStatus:
            complianceReviewStatus === "COMPLIANT_APPROVED" ? "APPROVED" : "REJECTED",
          transactionStatus:
            complianceReviewStatus === "COMPLIANT_APPROVED" ? "APPROVED" : "ON_HOLD",
          approvedById: actor.id,
          approvedAt: new Date(),
        },
      });

      return proj;
    });

    await recordAuditLog({
      userId: actor.id,
      action: "UNDERNAME_COMPLIANCE_REVIEWED",
      entityType: "UNDERNAME_PROJECT",
      entityId: id,
      summary: `Compliance status for ${existing.undernameCode} set to ${complianceReviewStatus}.`,
    });

    return NextResponse.json({ project: updated });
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
      return NextResponse.json({ error: "Project ID is required." }, { status: 400 });
    }
    const existing = await prisma.undernameProject.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Undername project not found." }, { status: 404 });
    }
    await prisma.$transaction([
      prisma.undernameProject.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.transaction.update({
        where: { id: existing.transactionId },
        data: { deletedAt: new Date() },
      }),
    ]);
    await recordAuditLog({
      userId: actor.id,
      action: "UNDERNAME_PROJECT_DELETED",
      entityType: "UNDERNAME_PROJECT",
      entityId: id,
      summary: `Soft-deleted Undername project ${existing.undernameCode}.`,
    });
    return NextResponse.json({ message: "Undername project archived." });
  } catch (err) {
    return apiError(err);
  }
}
