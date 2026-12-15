import { NextResponse } from "next/server";
import { DocumentAccessLevel, DocumentCategory } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hasPermission, hasRole, requireApiEmployee } from "@/lib/auth/session";
import {
  createSupabaseAdminClient,
  hasServiceRoleKey,
} from "@/lib/supabase/server";
import { generateReferenceCode } from "@/lib/utils";
import { recordAuditLog } from "@/lib/audit";

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "gei-documents";
const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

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
    const actor = await requireApiEmployee("view");
    const { searchParams } = new URL(request.url);
    const downloadId = searchParams.get("downloadId");

    if (downloadId) {
      const doc = await prisma.document.findFirst({
        where: { id: downloadId, deletedAt: null },
      });
      if (!doc) {
        return NextResponse.json({ error: "Document not found." }, { status: 404 });
      }
      if (
        doc.accessLevel === "RESTRICTED_FINANCE" &&
        !hasPermission(actor, "manage_financial_data")
      ) {
        return NextResponse.json(
          { error: "FORBIDDEN: Restricted financial document." },
          { status: 403 }
        );
      }
      if (
        doc.accessLevel === "MANAGEMENT_ONLY" &&
        !hasRole(actor, "director") &&
        !hasRole(actor, "super_admin")
      ) {
        return NextResponse.json(
          { error: "FORBIDDEN: Management-only document." },
          { status: 403 }
        );
      }

      if (!hasServiceRoleKey()) {
        return NextResponse.json(
          { error: "Supabase Storage is not configured in environment variables." },
          { status: 503 }
        );
      }

      const admin = createSupabaseAdminClient();
      const { data, error } = await admin.storage
        .from(doc.storageBucket)
        .createSignedUrl(doc.storagePath, 120);

      if (error || !data?.signedUrl) {
        return NextResponse.json(
          { error: error?.message ?? "Failed to generate signed download URL." },
          { status: 500 }
        );
      }

      await recordAuditLog({
        userId: actor.id,
        action: "DOCUMENT_ACCESSED",
        entityType: "DOCUMENT",
        entityId: doc.id,
        summary: `Generated signed access URL for ${doc.documentCode} (${doc.fileName}).`,
      });

      return NextResponse.json({ signedUrl: data.signedUrl });
    }

    const docs = await prisma.document.findMany({
      where: { deletedAt: null },
      include: {
        uploadedBy: { select: { fullName: true } },
        versions: { orderBy: { versionNumber: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = docs.filter((d) => {
      if (d.accessLevel === "RESTRICTED_FINANCE") {
        return hasPermission(actor, "manage_financial_data") || hasRole(actor, "super_admin");
      }
      if (d.accessLevel === "MANAGEMENT_ONLY") {
        return hasRole(actor, "director") || hasRole(actor, "super_admin");
      }
      return true;
    });

    return NextResponse.json({ documents: filtered });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireApiEmployee("create");
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const title = String(formData.get("title") || "").trim();
    const category = String(formData.get("category") || "OTHER") as DocumentCategory;
    const accessLevel = String(
      formData.get("accessLevel") || "INTERNAL_STANDARD"
    ) as DocumentAccessLevel;
    const notes = String(formData.get("notes") || "").trim();
    const existingDocId = String(formData.get("existingDocId") || "").trim();

    if (!file) {
      return NextResponse.json({ error: "A file attachment is required." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds maximum allowed size of 15 MB." },
        { status: 400 }
      );
    }

    if (!hasServiceRoleKey()) {
      return NextResponse.json(
        {
          error:
            "Supabase Storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in .env to store documents.",
        },
        { status: 503 }
      );
    }

    const admin = createSupabaseAdminClient();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${category.toLowerCase()}/${Date.now()}-${safeName}`;
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(storagePath, arrayBuffer, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Storage upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    if (existingDocId) {
      const existing = await prisma.document.findUnique({ where: { id: existingDocId } });
      if (!existing) {
        return NextResponse.json({ error: "Parent document not found." }, { status: 404 });
      }
      const nextVersion = existing.currentVersion + 1;
      const updated = await prisma.document.update({
        where: { id: existingDocId },
        data: {
          currentVersion: nextVersion,
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSizeBytes: file.size,
          storagePath,
          versions: {
            create: {
              versionNumber: nextVersion,
              fileName: file.name,
              storagePath,
              fileSizeBytes: file.size,
              uploadedById: actor.id,
              changeNotes: notes || `Uploaded version ${nextVersion}`,
            },
          },
        },
      });
      await recordAuditLog({
        userId: actor.id,
        action: "DOCUMENT_VERSION_UPLOADED",
        entityType: "DOCUMENT",
        entityId: updated.id,
        summary: `Uploaded v${nextVersion} for document ${updated.documentCode}.`,
      });
      return NextResponse.json({ document: updated }, { status: 201 });
    }

    const doc = await prisma.document.create({
      data: {
        documentCode: generateReferenceCode("DOC"),
        title: title || file.name,
        category,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileSizeBytes: file.size,
        storageBucket: BUCKET,
        storagePath,
        currentVersion: 1,
        accessLevel,
        uploadedById: actor.id,
        notes: notes || null,
        versions: {
          create: {
            versionNumber: 1,
            fileName: file.name,
            storagePath,
            fileSizeBytes: file.size,
            uploadedById: actor.id,
            changeNotes: "Initial upload",
          },
        },
      },
    });

    await recordAuditLog({
      userId: actor.id,
      action: "DOCUMENT_UPLOADED",
      entityType: "DOCUMENT",
      entityId: doc.id,
      summary: `Uploaded document ${doc.documentCode} (${doc.category}: ${doc.fileName}).`,
    });

    return NextResponse.json({ document: doc }, { status: 201 });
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
      return NextResponse.json({ error: "Document ID is required." }, { status: 400 });
    }
    const existing = await prisma.document.findFirst({ where: { id, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }
    await prisma.document.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordAuditLog({
      userId: actor.id,
      action: "DOCUMENT_DELETED",
      entityType: "DOCUMENT",
      entityId: id,
      summary: `Soft-deleted document ${existing.documentCode}.`,
    });
    return NextResponse.json({ message: "Document archived." });
  } catch (err) {
    return apiError(err);
  }
}
