import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireApiEmployee } from "@/lib/auth/session";
import {
  exchangeRateSchema,
  expenseSchema,
  paymentSchema,
} from "@/lib/validators/finance";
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
        { error: "FORBIDDEN: Financial permission required." },
        { status: 403 }
      );
    }

    const [payments, expenses, exchangeRates] = await Promise.all([
      prisma.payment.findMany({
        where: { deletedAt: null },
        include: {
          transaction: { select: { transactionCode: true } },
          invoice: { select: { invoiceNumber: true } },
          client: { select: { companyName: true } },
          supplier: { select: { companyName: true } },
        },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.expense.findMany({
        where: { deletedAt: null },
        include: {
          transaction: { select: { transactionCode: true } },
        },
        orderBy: { expenseDate: "desc" },
      }),
      prisma.exchangeRate.findMany({
        orderBy: { effectiveDate: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({ payments, expenses, exchangeRates });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_financial_data");
    const body = await request.json();

    if (body.kind === "EXCHANGE_RATE") {
      const parsed = exchangeRateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.errors[0]?.message ?? "Invalid exchange rate." },
          { status: 400 }
        );
      }
      const rate = await prisma.exchangeRate.create({
        data: {
          fromCurrency: parsed.data.fromCurrency.toUpperCase(),
          toCurrency: parsed.data.toCurrency.toUpperCase(),
          rate: parsed.data.rate,
          source: parsed.data.source || "Manual Entry",
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "EXCHANGE_RATE_RECORDED",
        entityType: "EXCHANGE_RATE",
        entityId: rate.id,
        summary: `Recorded FX rate ${rate.fromCurrency}/${rate.toCurrency} = ${rate.rate}.`,
      });
      return NextResponse.json({ exchangeRate: rate }, { status: 201 });
    }

    if (body.kind === "EXPENSE") {
      const parsed = expenseSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.errors[0]?.message ?? "Invalid expense." },
          { status: 400 }
        );
      }
      const d = parsed.data;
      if (!d.transactionId && !d.isNonTransactionEntry) {
        return NextResponse.json(
          {
            error:
              "Every expense must link to an originating transaction or be explicitly marked as a non-transaction overhead entry.",
          },
          { status: 400 }
        );
      }

      const baseAmount = new Decimal(d.amount).times(d.exchangeRate).toDecimalPlaces(2);
      const expense = await prisma.expense.create({
        data: {
          expenseCode: generateReferenceCode("EXP"),
          transactionId: d.transactionId || null,
          category: d.category,
          vendorName: d.vendorName || null,
          description: d.description,
          amount: d.amount,
          currency: d.currency.toUpperCase(),
          exchangeRate: d.exchangeRate,
          baseCurrencyAmount: baseAmount.toFixed(2),
          expenseDate: d.expenseDate ? new Date(d.expenseDate) : new Date(),
          paymentStatus: d.paymentStatus,
          isThirdPartyDisbursement: d.isThirdPartyDisbursement,
          isNonTransactionEntry: d.isNonTransactionEntry,
          recordedById: actor.id,
          notes: d.notes || null,
        },
      });

      await recordAuditLog({
        userId: actor.id,
        action: "EXPENSE_RECORDED",
        entityType: "EXPENSE",
        entityId: expense.id,
        summary: `Recorded expense ${expense.expenseCode} (${d.currency} ${d.amount}).`,
      });

      return NextResponse.json({ expense }, { status: 201 });
    }

    // Default: PAYMENT
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid payment." },
        { status: 400 }
      );
    }
    const d = parsed.data;
    if (!d.transactionId && !d.invoiceId && !d.isNonTransactionEntry) {
      return NextResponse.json(
        {
          error:
            "Every financial payment must connect to a transaction/invoice or be explicitly flagged as a non-transaction entry.",
        },
        { status: 400 }
      );
    }

    const baseAmount = new Decimal(d.amount).times(d.exchangeRate).toDecimalPlaces(2);

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          paymentCode: generateReferenceCode("PAY"),
          transactionId: d.transactionId || null,
          invoiceId: d.invoiceId || null,
          clientId: d.clientId || null,
          supplierId: d.supplierId || null,
          direction: d.direction,
          paymentMethod: d.paymentMethod,
          referenceNumber: d.referenceNumber || null,
          amount: d.amount,
          currency: d.currency.toUpperCase(),
          exchangeRate: d.exchangeRate,
          baseCurrencyAmount: baseAmount.toFixed(2),
          paymentDate: d.paymentDate ? new Date(d.paymentDate) : new Date(),
          status: "COMPLETED",
          isNonTransactionEntry: d.isNonTransactionEntry,
          nonTransactionCategory: d.nonTransactionCategory || null,
          recordedById: actor.id,
          notes: d.notes || null,
        },
      });

      // Automatically reconcile linked invoice partial/full payment status
      if (d.invoiceId) {
        const inv = await tx.invoice.findUnique({ where: { id: d.invoiceId } });
        if (inv) {
          const newPaid = new Decimal(inv.paidAmount.toString()).plus(d.amount);
          const total = new Decimal(inv.totalAmount.toString());
          const status = newPaid.gte(total) ? "PAID" : "PARTIAL";
          await tx.invoice.update({
            where: { id: inv.id },
            data: {
              paidAmount: newPaid.toFixed(2),
              paymentStatus: status,
            },
          });
        }
      }

      return created;
    });

    await recordAuditLog({
      userId: actor.id,
      action: "PAYMENT_RECORDED",
      entityType: "PAYMENT",
      entityId: payment.id,
      summary: `Recorded ${d.direction} payment ${payment.paymentCode} (${d.currency} ${d.amount}).`,
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_financial_data");
    const body = await request.json();
    const { id, reconciled } = body as { id: string; reconciled: boolean };

    const updated = await prisma.payment.update({
      where: { id },
      data: {
        reconciled,
        reconciledAt: reconciled ? new Date() : null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "PAYMENT_RECONCILED",
      entityType: "PAYMENT",
      entityId: id,
      summary: `Marked payment ${updated.paymentCode} reconciled=${reconciled}.`,
    });

    return NextResponse.json({ payment: updated });
  } catch (err) {
    return apiError(err);
  }
}
