import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { tradingOrderSchema } from "@/lib/validators/operations";
import { calculateTradingFinancials } from "@/lib/finance/calculator";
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
    const orders = await prisma.tradingOrder.findMany({
      where: { deletedAt: null },
      include: {
        supplier: { select: { id: true, companyName: true } },
        buyer: { select: { id: true, companyName: true } },
        product: { select: { id: true, name: true, unitOfMeasurement: true } },
        hsCode: { select: { id: true, hsCodeNumber: true } },
        transaction: { select: { id: true, transactionCode: true, transactionStatus: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ orders });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = tradingOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid trading order." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const calc = calculateTradingFinancials({
      quantity: d.quantity,
      purchaseUnitPrice: d.purchasePrice,
      sellingUnitPrice: d.sellingPrice,
      freightCost: d.freightCost,
      insuranceCost: d.insuranceCost,
      inlandTransportCost: d.inlandTransportCost,
      packagingCost: d.packagingCost,
      inspectionCost: d.inspectionCost,
      customsAndTaxCost: d.customsAndTaxCost,
      otherOperationalCost: d.otherOperationalCost,
    });

    const txnType =
      d.tradingCategory === "EXPORT_TRADING"
        ? "EXPORT_TRADING"
        : d.tradingCategory === "IMPORT_TRADING"
        ? "IMPORT_TRADING"
        : d.tradingCategory === "COMMODITY_TRADING"
        ? "COMMODITY_TRADING"
        : d.tradingCategory === "INTERNATIONAL_PROCUREMENT"
        ? "INTERNATIONAL_PROCUREMENT"
        : "GENERAL_TRADING";

    const result = await prisma.$transaction(async (tx) => {
      const txn = await tx.transaction.create({
        data: {
          transactionCode: generateReferenceCode("TXN"),
          transactionType: txnType,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          quantity: d.quantity,
          currency: d.currency.toUpperCase(),
          exchangeRate: d.exchangeRate,
          contractReference: d.contractReference || null,
          purchaseOrderRef: d.purchaseOrderNumber || null,
          salesOrderRef: d.salesOrderNumber || null,
          operationalCost: new Decimal(calc.totalDirectCosts).toFixed(2),
          revenue: calc.revenue,
          grossProfit: calc.grossProfit,
          netProfit: calc.netProfit,
          createdById: actor.id,
          notes: d.notes || null,
        },
      });

      await tx.transactionStatusHistory.create({
        data: {
          transactionId: txn.id,
          fromStatus: null,
          toStatus: "DRAFT",
          changedById: actor.id,
          notes: `Trading order created (${d.tradingCategory})`,
        },
      });

      const order = await tx.tradingOrder.create({
        data: {
          tradingCode: generateReferenceCode("TRD"),
          transactionId: txn.id,
          tradingCategory: d.tradingCategory,
          supplierId: d.supplierId || null,
          buyerId: d.buyerId || null,
          productId: d.productId || null,
          hsCodeId: d.hsCodeId || null,
          quantity: d.quantity,
          purchasePrice: d.purchasePrice,
          sellingPrice: d.sellingPrice,
          currency: d.currency.toUpperCase(),
          exchangeRate: d.exchangeRate,
          incoterms: d.incoterms || null,
          portOfLoading: d.portOfLoading || null,
          portOfDestination: d.portOfDestination || null,
          freightCost: d.freightCost,
          insuranceCost: d.insuranceCost,
          inlandTransportCost: d.inlandTransportCost,
          packagingCost: d.packagingCost,
          inspectionCost: d.inspectionCost,
          customsAndTaxCost: d.customsAndTaxCost,
          otherOperationalCost: d.otherOperationalCost,
          revenue: calc.revenue,
          grossProfit: calc.grossProfit,
          netProfit: calc.netProfit,
          contractReference: d.contractReference || null,
          purchaseOrderNumber: d.purchaseOrderNumber || null,
          salesOrderNumber: d.salesOrderNumber || null,
          notes: d.notes || null,
        },
      });

      return { txn, order };
    });

    await recordAuditLog({
      userId: actor.id,
      action: "TRADING_ORDER_CREATED",
      entityType: "TRADING_ORDER",
      entityId: result.order.id,
      summary: `Created trading order ${result.order.tradingCode} (Txn ${result.txn.transactionCode}), Revenue ${d.currency} ${calc.revenue}.`,
    });

    return NextResponse.json({ order: result.order }, { status: 201 });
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
      return NextResponse.json({ error: "Trading Order ID is required." }, { status: 400 });
    }
    const existing = await prisma.tradingOrder.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Trading Order not found." }, { status: 404 });
    }
    await prisma.$transaction([
      prisma.tradingOrder.update({ where: { id }, data: { deletedAt: new Date() } }),
      prisma.transaction.update({
        where: { id: existing.transactionId },
        data: { deletedAt: new Date() },
      }),
    ]);
    await recordAuditLog({
      userId: actor.id,
      action: "TRADING_ORDER_DELETED",
      entityType: "TRADING_ORDER",
      entityId: id,
      summary: `Soft-deleted trading order ${existing.tradingCode}.`,
    });
    return NextResponse.json({ message: "Trading order archived." });
  } catch (err) {
    return apiError(err);
  }
}
