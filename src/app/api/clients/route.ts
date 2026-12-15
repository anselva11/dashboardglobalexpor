import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { clientSchema } from "@/lib/validators/master-data";
import { generateReferenceCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/audit";
import { resolveOrCreateCompany } from "@/lib/master-data/company-link";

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
    const clients = await prisma.client.findMany({
      where: { deletedAt: null },
      include: {
        company: {
          include: {
            suppliers: { where: { deletedAt: null }, select: { id: true, supplierCode: true } },
            buyers: { where: { deletedAt: null }, select: { id: true, buyerCode: true } },
          },
        },
        _count: { select: { transactions: true, quotations: true, invoices: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ clients });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = clientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid client data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const duplicate = await prisma.client.findFirst({
      where: {
        deletedAt: null,
        OR: [
          {
            companyName: { equals: d.companyName, mode: "insensitive" },
            country: { equals: d.country, mode: "insensitive" },
          },
          ...(d.taxIdentification ? [{ taxIdentification: d.taxIdentification }] : []),
        ],
      },
    });
    if (duplicate && !body.allowDuplicateOverride) {
      return NextResponse.json(
        {
          error: `Potential duplicate client detected: ${duplicate.companyName} (${duplicate.clientCode}).`,
        },
        { status: 409 }
      );
    }

    const companyId = await resolveOrCreateCompany({
      linkCompanyId: d.linkCompanyId || null,
      companyName: d.companyName,
      legalName: d.legalName,
      country: d.country,
      address: d.businessAddress,
      taxId: d.taxIdentification,
      email: d.email,
      phone: d.phone,
    });

    const client = await prisma.client.create({
      data: {
        clientCode: generateReferenceCode("CLI"),
        companyId,
        companyName: d.companyName,
        legalName: d.legalName || null,
        country: d.country,
        businessAddress: d.businessAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        taxIdentification: d.taxIdentification || null,
        serviceCategory: d.serviceCategory || null,
        contractInfo: d.contractInfo || null,
        paymentTerms: d.paymentTerms || null,
        clientStatus: d.clientStatus,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "CLIENT_CREATED",
      entityType: "CLIENT",
      entityId: client.id,
      summary: `Registered client ${client.companyName} (${client.clientCode}) linked to company ${companyId}.`,
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("edit");
    const body = await request.json();
    const { id, ...rest } = body;
    if (!id) {
      return NextResponse.json({ error: "Client ID is required." }, { status: 400 });
    }

    const existing = await prisma.client.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    const parsed = clientSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid client update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.client.update({
      where: { id },
      data: {
        companyName: d.companyName,
        legalName: d.legalName || null,
        country: d.country,
        businessAddress: d.businessAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        taxIdentification: d.taxIdentification || null,
        serviceCategory: d.serviceCategory || null,
        contractInfo: d.contractInfo || null,
        paymentTerms: d.paymentTerms || null,
        clientStatus: d.clientStatus,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "CLIENT_UPDATED",
      entityType: "CLIENT",
      entityId: id,
      summary: `Updated client ${updated.companyName} (${updated.clientCode}).`,
    });

    return NextResponse.json({ client: updated });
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
      return NextResponse.json({ error: "Client ID is required." }, { status: 400 });
    }

    const existing = await prisma.client.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    await prisma.client.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "CLIENT_DELETED",
      entityType: "CLIENT",
      entityId: id,
      summary: `Soft-deleted client ${existing.companyName} (${existing.clientCode}).`,
    });

    return NextResponse.json({ message: "Client archived." });
  } catch (err) {
    return apiError(err);
  }
}
