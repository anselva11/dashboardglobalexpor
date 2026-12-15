import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { sourcingProjectSchema } from "@/lib/validators/operations";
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
    const projects = await prisma.sourcingProject.findMany({
      where: { deletedAt: null },
      include: {
        buyer: { select: { id: true, companyName: true } },
        supplier: { select: { id: true, companyName: true } },
        product: { select: { id: true, name: true } },
        hsCode: { select: { id: true, hsCodeNumber: true } },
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
    const parsed = sourcingProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid sourcing project." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const result = await prisma.$transaction(async (tx) => {
      const txn = await tx.transaction.create({
        data: {
          transactionCode: generateReferenceCode("TXN"),
          transactionType: "SOURCING",
          buyerId: d.buyerId || null,
          supplierId: d.supplierId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          quantity: d.requestedQuantity,
          currency: d.currency.toUpperCase(),
          revenue: d.sourcingFeeAmount,
          grossProfit: d.sourcingFeeAmount,
          netProfit: d.sourcingFeeAmount,
          createdById: actor.id,
          notes: d.notes || null,
        },
      });

      const project = await tx.sourcingProject.create({
        data: {
          sourcingCode: generateReferenceCode("SRC"),
          transactionId: txn.id,
          buyerId: d.buyerId || null,
          buyerRequirementId: d.buyerRequirementId || null,
          supplierId: d.supplierId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          requestedQuantity: d.requestedQuantity,
          targetPrice: d.targetPrice ?? null,
          quotedPrice: d.quotedPrice ?? null,
          moq: d.moq ?? null,
          currency: d.currency.toUpperCase(),
          specificationsSummary: d.specificationsSummary || null,
          inspectionRequired: d.inspectionRequired,
          inspectionStatus: d.inspectionStatus || null,
          inspectionNotes: d.inspectionNotes || null,
          sourcingFeeType: d.sourcingFeeType || null,
          sourcingFeeAmount: d.sourcingFeeAmount,
          sourcingStatus: d.sourcingStatus,
          notes: d.notes || null,
        },
      });

      return { txn, project };
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SOURCING_PROJECT_CREATED",
      entityType: "SOURCING_PROJECT",
      entityId: result.project.id,
      summary: `Created sourcing project ${result.project.sourcingCode}.`,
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
      return NextResponse.json({ error: "Sourcing ID is required." }, { status: 400 });
    }
    const existing = await prisma.sourcingProject.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Sourcing project not found." }, { status: 404 });
    }
    await prisma.$transaction([
      prisma.sourcingProject.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.transaction.update({
        where: { id: existing.transactionId },
        data: { deletedAt: new Date() },
      }),
    ]);
    await recordAuditLog({
      userId: actor.id,
      action: "SOURCING_PROJECT_DELETED",
      entityType: "SOURCING_PROJECT",
      entityId: id,
      summary: `Soft-deleted sourcing project ${existing.sourcingCode}.`,
    });
    return NextResponse.json({ message: "Sourcing project archived." });
  } catch (err) {
    return apiError(err);
  }
}
