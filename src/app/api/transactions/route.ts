import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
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
    const transactions = await prisma.transaction.findMany({
      where: { deletedAt: null },
      include: {
        client: { select: { companyName: true } },
        supplier: { select: { companyName: true } },
        buyer: { select: { companyName: true } },
        product: { select: { name: true } },
        hsCode: { select: { hsCodeNumber: true } },
        statusHistory: { orderBy: { createdAt: "desc" }, take: 5 },
      },
      orderBy: { transactionDate: "desc" },
    });
    return NextResponse.json({ transactions });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();

    const revenue = new Decimal(body.revenue || 0);
    const operationalCost = new Decimal(body.operationalCost || 0);
    const grossProfit = revenue.minus(operationalCost);

    const txn = await prisma.transaction.create({
      data: {
        transactionCode: generateReferenceCode("TXN"),
        transactionType: body.transactionType,
        clientId: body.clientId || null,
        supplierId: body.supplierId || null,
        buyerId: body.buyerId || null,
        productId: body.productId || null,
        hsCodeId: body.hsCodeId || null,
        quantity: body.quantity || 0,
        unitOfMeasurement: body.unitOfMeasurement || null,
        currency: (body.currency || "USD").toUpperCase(),
        exchangeRate: body.exchangeRate || 1,
        contractReference: body.contractReference || null,
        purchaseOrderRef: body.purchaseOrderRef || null,
        salesOrderRef: body.salesOrderRef || null,
        operationalCost: operationalCost.toFixed(2),
        revenue: revenue.toFixed(2),
        grossProfit: grossProfit.toFixed(2),
        netProfit: grossProfit.toFixed(2),
        createdById: actor.id,
        notes: body.notes || null,
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: "DRAFT",
            changedById: actor.id,
            notes: "Transaction created",
          },
        },
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "TRANSACTION_CREATED",
      entityType: "TRANSACTION",
      entityId: txn.id,
      summary: `Created transaction ${txn.transactionCode} (${txn.transactionType}).`,
    });

    return NextResponse.json({ transaction: txn }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("edit");
    const body = await request.json();
    const { id, action, transactionStatus, notes } = body as {
      id: string;
      action?: string;
      transactionStatus?: TransactionStatus;
      notes?: string;
    };

    const existing = await prisma.transaction.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }

    if (action === "APPROVE") {
      if (!hasPermission(actor, "approve")) {
        return NextResponse.json(
          { error: "Approve permission required." },
          { status: 403 }
        );
      }
      const updated = await prisma.transaction.update({
        where: { id },
        data: {
          approvalStatus: "APPROVED",
          transactionStatus: "APPROVED",
          approvedById: actor.id,
          approvedAt: new Date(),
          statusHistory: {
            create: {
              fromStatus: existing.transactionStatus,
              toStatus: "APPROVED",
              changedById: actor.id,
              notes: notes || "Approved for execution",
            },
          },
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "TRANSACTION_APPROVED",
        entityType: "TRANSACTION",
        entityId: id,
        summary: `Approved transaction ${existing.transactionCode}.`,
      });
      return NextResponse.json({ transaction: updated });
    }

    if (transactionStatus) {
      const updated = await prisma.transaction.update({
        where: { id },
        data: {
          transactionStatus,
          statusHistory: {
            create: {
              fromStatus: existing.transactionStatus,
              toStatus: transactionStatus,
              changedById: actor.id,
              notes: notes || null,
            },
          },
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "TRANSACTION_STATUS_UPDATED",
        entityType: "TRANSACTION",
        entityId: id,
        summary: `Transitioned transaction ${existing.transactionCode} from ${existing.transactionStatus} to ${transactionStatus}.`,
      });
      return NextResponse.json({ transaction: updated });
    }

    return NextResponse.json({ error: "No update specified." }, { status: 400 });
  } catch (err) {
    return apiError(err);
  }
}
