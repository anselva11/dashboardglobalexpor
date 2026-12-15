import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { companySettingsSchema } from "@/lib/validators/finance";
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

export async function GET(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_users");
    const { searchParams } = new URL(request.url);

    if (searchParams.get("backup") === "1") {
      const [
        suppliers,
        buyers,
        clients,
        products,
        hsCodes,
        transactions,
        quotations,
        invoices,
        shipments,
        payments,
        expenses,
        settings,
      ] = await Promise.all([
        prisma.supplier.findMany({ where: { deletedAt: null } }),
        prisma.buyer.findMany({ where: { deletedAt: null } }),
        prisma.client.findMany({ where: { deletedAt: null } }),
        prisma.product.findMany({ where: { deletedAt: null } }),
        prisma.hsCode.findMany({ where: { deletedAt: null } }),
        prisma.transaction.findMany({ where: { deletedAt: null } }),
        prisma.quotation.findMany({ where: { deletedAt: null } }),
        prisma.invoice.findMany({ where: { deletedAt: null } }),
        prisma.shipment.findMany({ where: { deletedAt: null } }),
        prisma.payment.findMany({ where: { deletedAt: null } }),
        prisma.expense.findMany({ where: { deletedAt: null } }),
        prisma.companySetting.findFirst(),
      ]);

      await recordAuditLog({
        userId: actor.id,
        action: "DATABASE_BACKUP_EXPORTED",
        entityType: "SYSTEM",
        summary: `Super Administrator ${actor.email} exported a full JSON database backup.`,
      });

      return NextResponse.json({
        exportedAt: new Date().toISOString(),
        company: settings?.companyName ?? "PT Global Expor Indonesia",
        data: {
          suppliers,
          buyers,
          clients,
          products,
          hsCodes,
          transactions,
          quotations,
          invoices,
          shipments,
          payments,
          expenses,
        },
      });
    }

    const settings = await prisma.companySetting.findFirst();
    return NextResponse.json({ settings });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("manage_users");
    const body = await request.json();
    const parsed = companySettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid settings." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await prisma.companySetting.findFirst();

    const updated = existing
      ? await prisma.companySetting.update({
          where: { id: existing.id },
          data: {
            companyName: d.companyName,
            legalName: d.legalName,
            address: d.address || null,
            city: d.city || null,
            country: d.country,
            phone: d.phone || null,
            email: d.email || null,
            website: d.website || null,
            taxId: d.taxId || null,
            nib: d.nib || null,
            npwp: d.npwp || null,
            defaultCurrency: d.defaultCurrency.toUpperCase(),
            defaultTaxRate: d.defaultTaxRate,
            bankDetails: d.bankDetails || null,
            quotationTermsDefault: d.quotationTermsDefault || null,
            invoiceTermsDefault: d.invoiceTermsDefault || null,
            quotationPrefix: d.quotationPrefix,
            invoicePrefix: d.invoicePrefix,
          },
        })
      : await prisma.companySetting.create({
          data: {
            companyName: d.companyName,
            legalName: d.legalName,
            address: d.address || null,
            city: d.city || null,
            country: d.country,
            phone: d.phone || null,
            email: d.email || null,
            website: d.website || null,
            taxId: d.taxId || null,
            nib: d.nib || null,
            npwp: d.npwp || null,
            defaultCurrency: d.defaultCurrency.toUpperCase(),
            defaultTaxRate: d.defaultTaxRate,
            bankDetails: d.bankDetails || null,
            quotationTermsDefault: d.quotationTermsDefault || null,
            invoiceTermsDefault: d.invoiceTermsDefault || null,
            quotationPrefix: d.quotationPrefix,
            invoicePrefix: d.invoicePrefix,
          },
        });

    await recordAuditLog({
      userId: actor.id,
      action: "SYSTEM_SETTINGS_UPDATED",
      entityType: "COMPANY_SETTINGS",
      entityId: updated.id,
      summary: `Updated company profile, currency (${d.defaultCurrency}), and template settings.`,
    });

    return NextResponse.json({ settings: updated });
  } catch (err) {
    return apiError(err);
  }
}
