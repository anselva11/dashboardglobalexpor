"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderLock, Upload, Download, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ConfirmDialog,
} from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";

interface DocumentRow {
  id: string;
  documentCode: string;
  title: string;
  category: string;
  fileName: string;
  fileSizeBytes: number;
  currentVersion: number;
  accessLevel: string;
  createdAt: string;
  uploadedBy?: { fullName: string } | null;
}

const CATEGORIES = [
  "NIB",
  "NPWP",
  "COMPANY_LEGAL",
  "EXPORT_DOCUMENT",
  "IMPORT_DOCUMENT",
  "COMMERCIAL_INVOICE",
  "PACKING_LIST",
  "BILL_OF_LADING",
  "CERTIFICATE_OF_ORIGIN",
  "PURCHASE_ORDER",
  "SALES_CONTRACT",
  "UNDERNAME_AGREEMENT",
  "PERMIT",
  "CERTIFICATION",
  "SUPPLIER_DOCUMENT",
  "BUYER_DOCUMENT",
  "PAYMENT_PROOF",
  "OTHER",
];

export function DocumentsClient({
  initialDocs,
  canCreate,
  canDelete,
}: {
  initialDocs: DocumentRow[];
  canCreate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialDocs);
  const [catFilter, setCatFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<DocumentRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("EXPORT_DOCUMENT");
  const [accessLevel, setAccessLevel] = useState("INTERNAL_STANDARD");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const filtered = useMemo(() => {
    if (catFilter === "ALL") return rows;
    return rows.filter((r) => r.category === catFilter);
  }, [rows, catFilter]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setSaving(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title || file.name);
      fd.append("category", category);
      fd.append("accessLevel", accessLevel);
      fd.append("notes", notes);

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to upload document.");
        return;
      }

      setModalOpen(false);
      setTitle("");
      setNotes("");
      setFile(null);
      const reload = await fetch("/api/documents");
      if (reload.ok) {
        const list = await reload.json();
        setRows(list.documents);
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDownload(doc: DocumentRow) {
    const res = await fetch(`/api/documents?downloadId=${doc.id}`);
    const json = await res.json();
    if (res.ok && json.signedUrl) {
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } else {
      alert(json.error || "Unable to generate download link.");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/documents?id=${deleting.id}`, { method: "DELETE" });
      if (res.ok) {
        setRows((prev) => prev.filter((r) => r.id !== deleting.id));
        setDeleting(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<DocumentRow>[] = [
    { key: "documentCode", header: "Doc ID" },
    {
      key: "title",
      header: "Document",
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.title}</p>
          <p className="text-[11px] text-slate-500">
            {r.fileName} &bull; {(r.fileSizeBytes / 1024).toFixed(1)} KB
          </p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (r) => <Badge variant="navy">{r.category.replace(/_/g, " ")}</Badge>,
    },
    {
      key: "currentVersion",
      header: "Version",
      render: (r) => <span className="font-mono">v{r.currentVersion}</span>,
    },
    {
      key: "accessLevel",
      header: "Access Policy",
      render: (r) => <Badge variant="default">{r.accessLevel.replace(/_/g, " ")}</Badge>,
    },
    {
      key: "createdAt",
      header: "Uploaded",
      render: (r) => (
        <div>
          <p>{formatDate(r.createdAt)}</p>
          <p className="text-[10px] text-slate-400">{r.uploadedBy?.fullName || "—"}</p>
        </div>
      ),
    },
    {
      key: "_actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => handleDownload(r)}
            title="Download Signed URL"
          >
            <Download className="h-3.5 w-3.5 text-[#2874C7]" />
          </Button>
          {canDelete && (
            <Button size="icon" variant="ghost" onClick={() => setDeleting(r)}>
              <Trash2 className="h-3.5 w-3.5 text-red-700" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Secure Document Management"
        description="Private Supabase Storage vault for NIB, NPWP, B/L, Packing Lists, Undername Agreements, Permits, and Payment Proofs with version tracking."
        actions={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)} size="sm">
              <Upload className="h-4 w-4" />
              Upload Document
            </Button>
          ) : null
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search document code, title, filename..."
        canExport={false}
        filterElement={
          <Select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 w-52"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        }
        emptyState={
          <EmptyState
            icon={FolderLock}
            title="Document Vault is Empty"
            description="Upload verified corporate, customs, shipping, and contractual documents into private encrypted storage."
            actionLabel={canCreate ? "Upload First Document" : undefined}
            onAction={canCreate ? () => setModalOpen(true) : undefined}
          />
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Enterprise Document</DialogTitle>
            <DialogDescription>
              Files are stored in the private `gei-documents` bucket with role-based access enforcement.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <div className="mb-3 rounded border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
              {error}
            </div>
          )}
          <form onSubmit={handleUpload} className="space-y-3">
            <div className="space-y-1">
              <Label>Document Title *</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.replace(/_/g, " ")}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Access Level</Label>
                <Select
                  value={accessLevel}
                  onChange={(e) => setAccessLevel(e.target.value)}
                >
                  <option value="INTERNAL_STANDARD">Internal Standard</option>
                  <option value="OPERATIONS">Operations</option>
                  <option value="RESTRICTED_FINANCE">Restricted Finance</option>
                  <option value="MANAGEMENT_ONLY">Management Only</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Select File (Max 15 MB) *</Label>
              <Input
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Uploading..." : "Upload Document"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Archive Document"
        description={`Archive ${deleting?.title}?`}
        confirmLabel="Archive"
        destructive
        loading={saving}
        onConfirm={handleDelete}
      />
    </div>
  );
}
