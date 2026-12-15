import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireApiEmployee } from "@/lib/auth/session";
import { invoiceSchema } from "@/lib/validators/finance";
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
    const actor = await requireApiEmployee();
    if (!hasPermission(actor, "manage_financial_data") && !hasRole(actor, "director")) {
      return NextResponse.json(
        { error: "FORBIDDEN: Financial data permission required." },
        { status: 403 }
      );
    }

    const invoices = await prisma.invoice.findMany({
      where: { deletedAt: null },
      include: {
        client: true,
        transaction: { select: { id: true, transactionCode: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ invoices });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_financial_data");
    const body = await request.json();
    const parsed = invoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid invoice data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const settings = await prisma.companySetting.findFirst();
    const prefix = settings?.invoicePrefix || "INV-GEI";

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
      };
    });

    const taxAmount = subtotal
      .times(new Decimal(d.taxRate).dividedBy(100))
      .toDecimalPlaces(2);
    const totalAmount = subtotal.plus(taxAmount).toDecimalPlaces(2);

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: generateReferenceCode(prefix),
        clientId: d.clientId,
        transactionId: d.transactionId || null,
        quotationId: d.quotationId || null,
        currency: d.currency.toUpperCase(),
        exchangeRate: d.exchangeRate,
        subtotal: subtotal.toFixed(2),
        taxRate: d.taxRate,
        taxAmount: taxAmount.toFixed(2),
        totalAmount: totalAmount.toFixed(2),
        dueDate: new Date(d.dueDate),
        bankDetailsSnapshot: d.bankDetailsSnapshot || settings?.bankDetails || null,
        notes: d.notes || settings?.invoiceTermsDefault || null,
        createdById: actor.id,
        items: { create: items },
      },
      include: { client: true, items: true },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "INVOICE_CREATED",
      entityType: "INVOICE",
      entityId: invoice.id,
      summary: `Issued invoice ${invoice.invoiceNumber} for ${d.currency} ${totalAmount.toFixed(2)}.`,
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_financial_data");
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Invoice ID is required." }, { status: 400 });
    }
    const existing = await prisma.invoice.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }
    await prisma.invoice.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "INVOICE_DELETED",
      entityType: "INVOICE",
      entityId: id,
      summary: `Soft-deleted invoice ${existing.invoiceNumber}.`,
    });
    return NextResponse.json({ message: "Invoice archived." });
  } catch (err) {
    return apiError(err);
  }
}
