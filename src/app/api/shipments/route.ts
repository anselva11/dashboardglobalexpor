import { NextResponse } from "next/server";
import { ShipmentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiEmployee } from "@/lib/auth/session";
import { shipmentSchema } from "@/lib/validators/operations";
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
    const shipments = await prisma.shipment.findMany({
      where: { deletedAt: null },
      include: {
        transaction: { select: { id: true, transactionCode: true, transactionType: true } },
        milestones: { orderBy: { occurredAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ shipments });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const body = await request.json();
    const parsed = shipmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Invalid shipment data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const shipment = await prisma.shipment.create({
      data: {
        shipmentCode: generateReferenceCode("SHP"),
        transactionId: d.transactionId,
        shippingCompany: d.shippingCompany || null,
        freightForwarder: d.freightForwarder || null,
        vesselName: d.vesselName || null,
        containerNumber: d.containerNumber || null,
        bookingNumber: d.bookingNumber || null,
        billOfLadingNumber: d.billOfLadingNumber || null,
        portOfLoading: d.portOfLoading,
        portOfDestination: d.portOfDestination,
        etd: d.etd ? new Date(d.etd) : null,
        eta: d.eta ? new Date(d.eta) : null,
        shipmentStatus: d.shipmentStatus,
        freightCost: d.freightCost,
        insuranceCost: d.insuranceCost,
        currency: d.currency.toUpperCase(),
        internalNotes: d.internalNotes || null,
        milestones: {
          create: {
            milestoneTitle: "Shipment Record Created",
            location: d.portOfLoading,
            status: d.shipmentStatus,
            notes: "Manual logistics schedule entered",
          },
        },
      },
      include: { transaction: true, milestones: true },
    });

    await prisma.transaction.update({
      where: { id: d.transactionId },
      data: { shipmentStatus: d.shipmentStatus },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SHIPMENT_CREATED",
      entityType: "SHIPMENT",
      entityId: shipment.id,
      summary: `Created shipment ${shipment.shipmentCode} (${d.portOfLoading} -> ${d.portOfDestination}).`,
    });

    return NextResponse.json({ shipment }, { status: 201 });
  } catch (err) {
    return apiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireApiEmployee("edit");
    const body = await request.json();
    const { id, shipmentStatus, milestoneTitle, location, notes } = body as {
      id: string;
      shipmentStatus: ShipmentStatus;
      milestoneTitle: string;
      location?: string;
      notes?: string;
    };

    const existing = await prisma.shipment.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
    }

    const updated = await prisma.shipment.update({
      where: { id },
      data: {
        shipmentStatus,
        milestones: {
          create: {
            milestoneTitle: milestoneTitle || shipmentStatus.replace(/_/g, " "),
            location: location || null,
            status: shipmentStatus,
            notes: notes || null,
          },
        },
      },
      include: { milestones: { orderBy: { occurredAt: "desc" } } },
    });

    await prisma.transaction.update({
      where: { id: existing.transactionId },
      data: { shipmentStatus },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "SHIPMENT_MILESTONE_UPDATED",
      entityType: "SHIPMENT",
      entityId: id,
      summary: `Manual milestone logged for ${existing.shipmentCode}: ${shipmentStatus}.`,
    });

    return NextResponse.json({ shipment: updated });
  } catch (err) {
    return apiError(err);
  }
}
