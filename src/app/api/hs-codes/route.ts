import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireApiEmployee } from "@/lib/auth/session";
import { hsCodeSchema } from "@/lib/validators/master-data";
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
    const hsCodes = await prisma.hsCode.findMany({
      where: { deletedAt: null },
      include: {
        verifiedBy: { select: { fullName: true } },
        _count: { select: { primaryProducts: true, productLinks: true } },
      },
      orderBy: [{ hsCodeNumber: "asc" }, { jurisdictionCountry: "asc" }],
    });
    return NextResponse.json({ hsCodes });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = hsCodeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid HS Code data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const effectiveDate = d.effectiveDate ? new Date(d.effectiveDate) : null;
    const expirationDate = d.expirationDate ? new Date(d.expirationDate) : null;

    if (effectiveDate && expirationDate && expirationDate < effectiveDate) {
      return NextResponse.json(
        { error: "Expiration date cannot precede effective date." },
        { status: 400 }
      );
    }

    const existing = await prisma.hsCode.findFirst({
      where: {
        deletedAt: null,
        hsCodeNumber: d.hsCodeNumber,
        jurisdictionCountry: { equals: d.jurisdictionCountry, mode: "insensitive" },
        effectiveDate,
      },
    });
    if (existing) {
      return NextResponse.json(
        {
          error: `HS Code ${d.hsCodeNumber} for ${d.jurisdictionCountry} with this effective date already exists.`,
        },
        { status: 409 }
      );
    }

    const hsCode = await prisma.hsCode.create({
      data: {
        hsCodeId: generateReferenceCode("HSC"),
        hsCodeNumber: d.hsCodeNumber,
        description: d.description,
        classificationLevel: d.classificationLevel,
        chapter: d.chapter,
        heading: d.heading || null,
        subheading: d.subheading || null,
        jurisdictionCountry: d.jurisdictionCountry,
        importDutyRate: d.importDutyRate,
        exportDutyRate: d.exportDutyRate,
        vatRate: d.vatRate,
        otherApplicableTaxes: d.otherApplicableTaxes || null,
        restrictions: d.restrictions || null,
        requiredPermits: d.requiredPermits || null,
        regulatoryReferences: d.regulatoryReferences || null,
        effectiveDate,
        expirationDate,
        verificationStatus: d.verificationStatus,
        sourceReference: d.sourceReference,
        lastVerifiedDate: d.lastVerifiedDate
          ? new Date(d.lastVerifiedDate)
          : d.verificationStatus === "VERIFIED"
          ? new Date()
          : null,
        verifiedById: d.verificationStatus === "VERIFIED" ? actor.id : null,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "HS_CODE_CREATED",
      entityType: "HS_CODE",
      entityId: hsCode.id,
      summary: `Entered HS Code ${hsCode.hsCodeNumber} (${hsCode.jurisdictionCountry}) sourced from ${hsCode.sourceReference}.`,
    });

    return NextResponse.json({ hsCode }, { status: 201 });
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
      return NextResponse.json({ error: "HS Code ID is required." }, { status: 400 });
    }

    const existing = await prisma.hsCode.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "HS Code record not found." }, { status: 404 });
    }

    if (rest.action === "VERIFY") {
      if (!hasPermission(actor, "approve")) {
        return NextResponse.json(
          { error: "Approve permission required to verify regulatory HS Codes." },
          { status: 403 }
        );
      }
      const updated = await prisma.hsCode.update({
        where: { id },
        data: {
          verificationStatus: rest.verificationStatus,
          lastVerifiedDate: new Date(),
          verifiedById: actor.id,
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "HS_CODE_VERIFIED",
        entityType: "HS_CODE",
        entityId: id,
        summary: `Verified HS Code ${existing.hsCodeNumber} (${existing.jurisdictionCountry}) as ${rest.verificationStatus}.`,
      });
      return NextResponse.json({ hsCode: updated });
    }

    const parsed = hsCodeSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid HS Code update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.hsCode.update({
      where: { id },
      data: {
        hsCodeNumber: d.hsCodeNumber,
        description: d.description,
        classificationLevel: d.classificationLevel,
        chapter: d.chapter,
        heading: d.heading || null,
        subheading: d.subheading || null,
        jurisdictionCountry: d.jurisdictionCountry,
        importDutyRate: d.importDutyRate,
        exportDutyRate: d.exportDutyRate,
        vatRate: d.vatRate,
        otherApplicableTaxes: d.otherApplicableTaxes || null,
        restrictions: d.restrictions || null,
        requiredPermits: d.requiredPermits || null,
        regulatoryReferences: d.regulatoryReferences || null,
        effectiveDate: d.effectiveDate ? new Date(d.effectiveDate) : null,
        expirationDate: d.expirationDate ? new Date(d.expirationDate) : null,
        verificationStatus: d.verificationStatus,
        sourceReference: d.sourceReference,
        lastVerifiedDate: d.lastVerifiedDate
          ? new Date(d.lastVerifiedDate)
          : existing.lastVerifiedDate,
        internalNotes: d.internalNotes || null,
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "HS_CODE_UPDATED",
      entityType: "HS_CODE",
      entityId: id,
      summary: `Updated HS Code ${updated.hsCodeNumber} (${updated.jurisdictionCountry}).`,
    });

    return NextResponse.json({ hsCode: updated });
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
      return NextResponse.json({ error: "HS Code ID is required." }, { status: 400 });
    }
    const existing = await prisma.hsCode.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "HS Code not found." }, { status: 404 });
    }
    await prisma.hsCode.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "HS_CODE_DELETED",
      entityType: "HS_CODE",
      entityId: id,
      summary: `Soft-deleted HS Code ${existing.hsCodeNumber}.`,
    });
    return NextResponse.json({ message: "HS Code archived." });
  } catch (err) {
    return apiError(err);
  }
}
