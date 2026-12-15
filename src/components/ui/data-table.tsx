"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Download,
  FileSpreadsheet,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  downloadCsv,
  downloadExcel,
  downloadTablePdf,
  type ExportColumn,
} from "@/lib/export";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  exportValue?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  sortable?: boolean;
}

interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: DataTableColumn<T>[];
  searchPlaceholder?: string;
  searchKeys?: string[];
  exportFilename?: string;
  exportTitle?: string;
  filterElement?: React.ReactNode;
  emptyState: React.ReactNode;
  pageSize?: number;
  canExport?: boolean;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder = "Search records...",
  searchKeys = [],
  exportFilename = "gei-export",
  exportTitle = "PT Global Expor Indonesia Report",
  filterElement,
  emptyState,
  pageSize = 15,
  canExport = true,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;

    return data.filter((row) => {
      const record = row as unknown as Record<string, unknown>;
      const keys = searchKeys.length > 0 ? searchKeys : Object.keys(record);
      return keys.some((k) => {
        const val = record[k];
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(q);
      });
    });
  }, [data, query, searchKeys]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const buildExportPayload = () => {
    const exportCols: ExportColumn[] = columns
      .filter((c) => c.key !== "_actions")
      .map((c) => ({ header: c.header, key: c.key }));

    const exportRows = filtered.map((row) => {
      const out: Record<string, unknown> = {};
      const record = row as unknown as Record<string, unknown>;
      for (const col of columns) {
        if (col.key === "_actions") continue;
        out[col.key] = col.exportValue ? col.exportValue(row) : record[col.key] ?? "";
      }
      return out;
    });

    return { exportCols, exportRows };
  };

  if (data.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(16,43,80,0.04)]">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
              className="pl-8"
            />
          </div>
          {filterElement}
        </div>

        {canExport && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const { exportCols, exportRows } = buildExportPayload();
                downloadExcel(exportFilename, exportTitle, exportCols, exportRows);
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const { exportCols, exportRows } = buildExportPayload();
                downloadCsv(exportFilename, exportCols, exportRows);
              }}
            >
              <Download className="h-3.5 w-3.5 text-[#2874C7]" />
              CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const { exportCols, exportRows } = buildExportPayload();
                downloadTablePdf({
                  filename: exportFilename,
                  title: exportTitle,
                  subtitle: `Generated ${new Date().toLocaleDateString("en-GB")} • ${filtered.length} record(s)`,
                  columns: exportCols,
                  rows: exportRows,
                });
              }}
            >
              <FileText className="h-3.5 w-3.5 text-red-700" />
              PDF
            </Button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 ${
                    col.align === "right"
                      ? "text-right"
                      : col.align === "center"
                      ? "text-center"
                      : "text-left"
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No records match your current search or filter criteria.
                </td>
              </tr>
            ) : (
              paginated.map((row) => {
                const record = row as unknown as Record<string, unknown>;
                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3 text-slate-700 ${
                          col.align === "right"
                            ? "text-right tabular-nums"
                            : col.align === "center"
                            ? "text-center"
                            : "text-left"
                        }`}
                      >
                        {col.render
                          ? col.render(row)
                          : record[col.key] !== null && record[col.key] !== undefined && record[col.key] !== ""
                          ? String(record[col.key])
                          : "—"}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
        <span>
          Showing {paginated.length} of {filtered.length} record(s)
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="px-2 font-medium text-slate-700">
            Page {currentPage} / {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
