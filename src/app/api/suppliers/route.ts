import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireApiEmployee } from "@/lib/auth/session";
import { supplierSchema } from "@/lib/validators/master-data";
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
    const employee = await requireApiEmployee("view");
    const canSeeBanking =
      hasPermission(employee, "manage_financial_data") || hasRole(employee, "director");

    const suppliers = await prisma.supplier.findMany({
      where: { deletedAt: null },
      include: {
        company: { select: { id: true, companyCode: true, companyName: true } },
        _count: { select: { transactions: true, supplierProducts: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const sanitized = suppliers.map((s) =>
      canSeeBanking
        ? s
        : {
            ...s,
            bankName: null,
            bankBranch: null,
            bankAccountNumber: null,
            bankAccountHolder: null,
            swiftCode: null,
            npwp: s.npwp ? "Restricted" : null,
          }
    );

    return NextResponse.json({ suppliers: sanitized });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = supplierSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid supplier data." },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Duplicate Detection
    const duplicate = await prisma.supplier.findFirst({
      where: {
        deletedAt: null,
        OR: [
          {
            companyName: { equals: d.companyName, mode: "insensitive" },
            country: { equals: d.country, mode: "insensitive" },
          },
          ...(d.nib ? [{ nib: d.nib }] : []),
          ...(d.npwp ? [{ npwp: d.npwp }] : []),
        ],
      },
    });

    if (duplicate && !body.allowDuplicateOverride) {
      return NextResponse.json(
        {
          error: `Potential duplicate supplier detected: ${duplicate.companyName} (${duplicate.supplierCode}).`,
        },
        { status: 409 }
      );
    }

    const companyId = await resolveOrCreateCompany({
      linkCompanyId: d.linkCompanyId || null,
      companyName: d.companyName,
      legalName: d.legalBusinessName,
      country: d.country,
      province: d.province,
      city: d.city,
      address: d.registeredAddress,
      nib: d.nib,
      npwp: d.npwp,
      website: d.website,
      email: d.email,
      phone: d.phone,
    });

    const canWriteBanking =
      hasPermission(actor, "manage_financial_data") || hasRole(actor, "director");

    const supplier = await prisma.supplier.create({
      data: {
        supplierCode: generateReferenceCode("SUP"),
        companyId,
        companyName: d.companyName,
        legalBusinessName: d.legalBusinessName || null,
        country: d.country,
        province: d.province || null,
        city: d.city || null,
        registeredAddress: d.registeredAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        website: d.website || null,
        businessRegistrationNo: d.businessRegistrationNo || null,
        nib: d.nib || null,
        npwp: d.npwp || null,
        businessCategory: d.businessCategory || null,
        productsSupplied: d.productsSupplied || null,
        productSpecifications: d.productSpecifications || null,
        minimumOrderQuantity: d.minimumOrderQuantity ?? null,
        monthlyProductionCapacity: d.monthlyProductionCapacity ?? null,
        unitPrice: d.unitPrice ?? null,
        currency: d.currency.toUpperCase(),
        paymentTerms: d.paymentTerms || null,
        incoterms: d.incoterms || null,
        portOfLoading: d.portOfLoading || null,
        exportExperience: d.exportExperience || null,
        certifications: d.certifications || null,
        bankName: canWriteBanking ? d.bankName || null : null,
        bankBranch: canWriteBanking ? d.bankBranch || null : null,
        bankAccountNumber: canWriteBanking ? d.bankAccountNumber || null : null,
        bankAccountHolder: canWriteBanking ? d.bankAccountHolder || null : null,
        swiftCode: canWriteBanking ? d.swiftCode || null : null,
        verificationStatus: d.verificationStatus,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SUPPLIER_CREATED",
      entityType: "SUPPLIER",
      entityId: supplier.id,
      summary: `Registered supplier ${supplier.companyName} (${supplier.supplierCode}).`,
    });

    return NextResponse.json({ supplier }, { status: 201 });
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
      return NextResponse.json({ error: "Supplier ID is required." }, { status: 400 });
    }

    const existing = await prisma.supplier.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
    }

    if (rest.action === "VERIFY") {
      if (!hasPermission(actor, "approve")) {
        return NextResponse.json(
          { error: "Approve permission required for supplier verification." },
          { status: 403 }
        );
      }
      const updated = await prisma.supplier.update({
        where: { id },
        data: { verificationStatus: rest.verificationStatus },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "SUPPLIER_VERIFICATION_UPDATED",
        entityType: "SUPPLIER",
        entityId: id,
        summary: `Updated supplier ${existing.companyName} verification to ${rest.verificationStatus}.`,
      });
      return NextResponse.json({ supplier: updated });
    }

    const parsed = supplierSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid supplier update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const canWriteBanking =
      hasPermission(actor, "manage_financial_data") || hasRole(actor, "director");

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        companyName: d.companyName,
        legalBusinessName: d.legalBusinessName || null,
        country: d.country,
        province: d.province || null,
        city: d.city || null,
        registeredAddress: d.registeredAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        website: d.website || null,
        businessRegistrationNo: d.businessRegistrationNo || null,
        nib: d.nib || null,
        npwp: d.npwp || null,
        businessCategory: d.businessCategory || null,
        productsSupplied: d.productsSupplied || null,
        productSpecifications: d.productSpecifications || null,
        minimumOrderQuantity: d.minimumOrderQuantity ?? null,
        monthlyProductionCapacity: d.monthlyProductionCapacity ?? null,
        unitPrice: d.unitPrice ?? null,
        currency: d.currency.toUpperCase(),
        paymentTerms: d.paymentTerms || null,
        incoterms: d.incoterms || null,
        portOfLoading: d.portOfLoading || null,
        exportExperience: d.exportExperience || null,
        certifications: d.certifications || null,
        ...(canWriteBanking
          ? {
              bankName: d.bankName || null,
              bankBranch: d.bankBranch || null,
              bankAccountNumber: d.bankAccountNumber || null,
              bankAccountHolder: d.bankAccountHolder || null,
              swiftCode: d.swiftCode || null,
            }
          : {}),
        verificationStatus: d.verificationStatus,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SUPPLIER_UPDATED",
      entityType: "SUPPLIER",
      entityId: id,
      summary: `Updated supplier ${updated.companyName} (${updated.supplierCode}).`,
    });

    return NextResponse.json({ supplier: updated });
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
      return NextResponse.json({ error: "Supplier ID is required." }, { status: 400 });
    }

    const existing = await prisma.supplier.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
    }

    await prisma.supplier.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SUPPLIER_DELETED",
      entityType: "SUPPLIER",
      entityId: id,
      summary: `Soft-deleted supplier ${existing.companyName} (${existing.supplierCode}).`,
    });

    return NextResponse.json({ message: "Supplier archived." });
  } catch (err) {
    return apiError(err);
  }
}
