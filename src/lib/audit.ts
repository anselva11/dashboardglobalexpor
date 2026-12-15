import { LoginEventType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

interface AuditInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  oldValues?: unknown;
  newValues?: unknown;
  ipAddress?: string | null;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        oldValues: input.oldValues
          ? (input.oldValues as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        newValues: input.newValues
          ? (input.newValues as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to persist audit log:", err);
  }
}

export async function recordLoginAudit(params: {
  userId?: string | null;
  email: string;
  eventType: LoginEventType;
  ipAddress?: string | null;
  userAgent?: string | null;
  reason?: string | null;
}): Promise<void> {
  try {
    await prisma.loginAuditLog.create({
      data: {
        userId: params.userId ?? null,
        email: params.email.toLowerCase(),
        eventType: params.eventType,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
        reason: params.reason ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to persist login audit log:", err);
  }
}
