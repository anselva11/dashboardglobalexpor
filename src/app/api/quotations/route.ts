import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
import { quotationSchema } from "@/lib/validators/finance";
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
    const quotations = await prisma.quotation.findMany({
      where: { deletedAt: null },
      include: {
        client: true,
        items: true,
        convertedTransaction: { select: { id: true, transactionCode: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ quotations });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = quotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid quotation." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const settings = await prisma.companySetting.findFirst();
    const prefix = settings?.quotationPrefix || "QUO-GEI";

    let subtotal = new Decimal(0);
    const items = d.items.map((item) => {
      const lineTotal = new Decimal(item.quantity)
        .times(item.unitPrice)
        .toDecimalPlaces(2);
      subtotal = subtotal.plus(lineTotal);
      return {
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        lineTotal: lineTotal.toFixed(2),
        itemCategory: item.itemCategory,
      };
    });

    const taxableBase = Decimal.max(
      0,
      subtotal.plus(d.additionalCosts).minus(d.discountAmount)
    );
    const taxAmount = taxableBase
      .times(new Decimal(d.taxRate).dividedBy(100))
      .toDecimalPlaces(2);
    const totalAmount = taxableBase.plus(taxAmount).toDecimalPlaces(2);

    const quotation = await prisma.quotation.create({
      data: {
        quotationNumber: generateReferenceCode(prefix),
        clientId: d.clientId,
        serviceCategory: d.serviceCategory,
        title: d.title,
        description: d.description || null,
        currency: d.currency.toUpperCase(),
        exchangeRate: d.exchangeRate,
        subtotal: subtotal.toFixed(2),
        additionalCosts: d.additionalCosts,
        discountAmount: d.discountAmount,
        taxRate: d.taxRate,
        taxAmount: taxAmount.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        paymentTerms: d.paymentTerms || settings?.quotationTermsDefault || null,
        validUntil: d.validUntil ? new Date(d.validUntil) : null,
        approvalStatus: "PENDING_APPROVAL",
        notes: d.notes || null,
        createdById: actor.id,
        items: { create: items },
      },
      include: { client: true, items: true },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "QUOTATION_CREATED",
      entityType: "QUOTATION",
      entityId: quotation.id,
      summary: `Created quotation ${quotation.quotationNumber} for ${d.currency} ${totalAmount.toFixed(2)}.`,
    });

    return NextResponse.json({ quotation }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("edit");
    const body = await request.json();
    const { id, action } = body as { id: string; action: string };

    const quotation = await prisma.quotation.findFirst({
      where: { id, deletedAt: null },
      include: { items: true },
    });
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }

    if (action === "APPROVE" || action === "REJECT") {
      if (!hasPermission(actor, "approve")) {
        return NextResponse.json(
          { error: "Approve permission required." },
          { status: 403 }
        );
      }
      const nextStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
      const updated = await prisma.quotation.update({
        where: { id },
        data: {
          approvalStatus: nextStatus,
          approvedById: actor.id,
          approvedAt: new Date(),
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: `QUOTATION_${nextStatus}`,
        entityType: "QUOTATION",
        entityId: id,
        summary: `Quotation ${quotation.quotationNumber} marked ${nextStatus}.`,
      });
      return NextResponse.json({ quotation: updated });
    }

    if (action === "CONVERT_TO_TRANSACTION") {
      if (quotation.approvalStatus !== "APPROVED") {
        return NextResponse.json(
          { error: "Only APPROVED quotations can be converted into a Transaction." },
          { status: 400 }
        );
      }
      if (quotation.convertedTransactionId) {
        return NextResponse.json(
          { error: "Quotation has already been converted." },
          { status: 409 }
        );
      }

      const txn = await prisma.$transaction(async (tx) => {
        const createdTxn = await tx.transaction.create({
          data: {
            transactionCode: generateReferenceCode("TXN"),
            transactionType: "OTHER_SERVICE",
            clientId: quotation.clientId,
            currency: quotation.currency,
            exchangeRate: quotation.exchangeRate,
            revenue: quotation.subtotal,
            grossProfit: quotation.subtotal,
            netProfit: quotation.subtotal,
            approvalStatus: "APPROVED",
            transactionStatus: "APPROVED",
            approvedById: actor.id,
            approvedAt: new Date(),
            createdById: actor.id,
            notes: `Converted from quotation ${quotation.quotationNumber}`,
            items: {
              create: quotation.items.map((it) => ({
                description: it.description,
                quantity: it.quantity,
                unit: it.unit,
                unitPrice: it.unitPrice,
                totalPrice: it.lineTotal,
                currency: quotation.currency,
              })),
            },
          },
        });

        await tx.quotation.update({
          where: { id },
          data: { convertedTransactionId: createdTxn.id },
        });

        return createdTxn;
      });

      await recordAuditLog({
        userId: actor.id,
        action: "QUOTATION_CONVERTED",
        entityType: "QUOTATION",
        entityId: id,
        summary: `Converted quotation ${quotation.quotationNumber} into transaction ${txn.transactionCode}.`,
      });

      return NextResponse.json({ transaction: txn });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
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
      return NextResponse.json({ error: "Quotation ID is required." }, { status: 400 });
    }
    const existing = await prisma.quotation.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Quotation not found." }, { status: 404 });
    }
    await prisma.quotation.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "QUOTATION_DELETED",
      entityType: "QUOTATION",
      entityId: id,
      summary: `Soft-deleted quotation ${existing.quotationNumber}.`,
    });
    return NextResponse.json({ message: "Quotation archived." });
  } catch (err) {
    return apiError(err);
  }
}
