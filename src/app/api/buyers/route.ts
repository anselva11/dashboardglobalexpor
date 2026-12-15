import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
import { buyerSchema } from "@/lib/validators/master-data";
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
    const buyers = await prisma.buyer.findMany({
      where: { deletedAt: null },
      include: {
        company: { select: { id: true, companyCode: true, companyName: true } },
        requirements: { where: { deletedAt: null } },
        _count: { select: { transactions: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ buyers });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();

    if (body.action === "ADD_REQUIREMENT") {
      const reqItem = await prisma.buyerRequirement.create({
        data: {
          buyerId: body.buyerId,
          productId: body.productId || null,
          hsCodeId: body.hsCodeId || null,
          productName: body.productName,
          specifications: body.specifications || null,
          requiredQuantity: body.requiredQuantity,
          unitOfMeasurement: body.unitOfMeasurement || "MT",
          targetPrice: body.targetPrice || null,
          currency: (body.currency || "USD").toUpperCase(),
          incoterms: body.incoterms || null,
          destinationPort: body.destinationPort || null,
          destinationCountry: body.destinationCountry || null,
          notes: body.notes || null,
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "BUYER_REQUIREMENT_CREATED",
        entityType: "BUYER_REQUIREMENT",
        entityId: reqItem.id,
        summary: `Added buyer requirement for ${reqItem.productName}.`,
      });
      return NextResponse.json({ requirement: reqItem }, { status: 201 });
    }

    const parsed = buyerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid buyer data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const duplicate = await prisma.buyer.findFirst({
      where: {
        deletedAt: null,
        companyName: { equals: d.companyName, mode: "insensitive" },
        country: { equals: d.country, mode: "insensitive" },
      },
    });
    if (duplicate && !body.allowDuplicateOverride) {
      return NextResponse.json(
        {
          error: `Potential duplicate buyer detected: ${duplicate.companyName} (${duplicate.buyerCode}).`,
        },
        { status: 409 }
      );
    }

    const companyId = await resolveOrCreateCompany({
      linkCompanyId: d.linkCompanyId || null,
      companyName: d.companyName,
      country: d.country,
      address: d.businessAddress,
      website: d.website,
      email: d.email,
      phone: d.phone,
    });

    const buyer = await prisma.buyer.create({
      data: {
        buyerCode: generateReferenceCode("BUY"),
        companyId,
        companyName: d.companyName,
        country: d.country,
        businessAddress: d.businessAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        website: d.website || null,
        buyerType: d.buyerType || null,
        industry: d.industry || null,
        requiredProducts: d.requiredProducts || null,
        productSpecifications: d.productSpecifications || null,
        estimatedOrderQuantity: d.estimatedOrderQuantity ?? null,
        targetPrice: d.targetPrice ?? null,
        targetCurrency: d.targetCurrency.toUpperCase(),
        destinationPort: d.destinationPort || null,
        preferredIncoterms: d.preferredIncoterms || null,
        paymentTerms: d.paymentTerms || null,
        importLicenseInfo: d.importLicenseInfo || null,
        verificationStatus: d.verificationStatus,
        tradeHistorySummary: d.tradeHistorySummary || null,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "BUYER_CREATED",
      entityType: "BUYER",
      entityId: buyer.id,
      summary: `Registered buyer ${buyer.companyName} (${buyer.buyerCode}).`,
    });

    return NextResponse.json({ buyer }, { status: 201 });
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
      return NextResponse.json({ error: "Buyer ID is required." }, { status: 400 });
    }

    const existing = await prisma.buyer.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Buyer not found." }, { status: 404 });
    }

    if (rest.action === "VERIFY") {
      if (!hasPermission(actor, "approve")) {
        return NextResponse.json(
          { error: "Approve permission required." },
          { status: 403 }
        );
      }
      const updated = await prisma.buyer.update({
        where: { id },
        data: { verificationStatus: rest.verificationStatus },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "BUYER_VERIFICATION_UPDATED",
        entityType: "BUYER",
        entityId: id,
        summary: `Updated buyer ${existing.companyName} verification to ${rest.verificationStatus}.`,
      });
      return NextResponse.json({ buyer: updated });
    }

    const parsed = buyerSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid buyer update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.buyer.update({
      where: { id },
      data: {
        companyName: d.companyName,
        country: d.country,
        businessAddress: d.businessAddress || null,
        contactPerson: d.contactPerson,
        email: d.email || null,
        phone: d.phone || null,
        website: d.website || null,
        buyerType: d.buyerType || null,
        industry: d.industry || null,
        requiredProducts: d.requiredProducts || null,
        productSpecifications: d.productSpecifications || null,
        estimatedOrderQuantity: d.estimatedOrderQuantity ?? null,
        targetPrice: d.targetPrice ?? null,
        targetCurrency: d.targetCurrency.toUpperCase(),
        destinationPort: d.destinationPort || null,
        preferredIncoterms: d.preferredIncoterms || null,
        paymentTerms: d.paymentTerms || null,
        importLicenseInfo: d.importLicenseInfo || null,
        verificationStatus: d.verificationStatus,
        tradeHistorySummary: d.tradeHistorySummary || null,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "BUYER_UPDATED",
      entityType: "BUYER",
      entityId: id,
      summary: `Updated buyer ${updated.companyName} (${updated.buyerCode}).`,
    });

    return NextResponse.json({ buyer: updated });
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
      return NextResponse.json({ error: "Buyer ID is required." }, { status: 400 });
    }

    const existing = await prisma.buyer.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Buyer not found." }, { status: 404 });
    }

    await prisma.buyer.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "BUYER_DELETED",
      entityType: "BUYER",
      entityId: id,
      summary: `Soft-deleted buyer ${existing.companyName} (${existing.buyerCode}).`,
    });

    return NextResponse.json({ message: "Buyer archived." });
  } catch (err) {
    return apiError(err);
  }
}
