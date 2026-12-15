import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ExportColumn {
  header: string;
  key: string;
  width?: number;
}

export function downloadCsv(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): void {
  const escape = (val: unknown) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escape(c.header)).join(",");
  const dataLines = rows.map((row) =>
    columns.map((c) => escape(row[c.key])).join(",")
  );
  const csvContent = [headerLine, ...dataLines].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

export async function downloadExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PT Global Expor Indonesia";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));
  sheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width ?? 20,
  }));

  // Corporate Navy header styling
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF102B50" },
  };

  for (const row of rows) {
    const normalized: Record<string, unknown> = {};
    for (const col of columns) {
      normalized[col.key] = row[col.key] ?? "";
    }
    sheet.addRow(normalized);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(blob, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

export function downloadTablePdf(params: {
  filename: string;
  title: string;
  subtitle?: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
}): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFillColor(16, 43, 80); // #102B50
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 56, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PT GLOBAL EXPOR INDONESIA", 32, 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(params.title, 32, 42);

  if (params.subtitle) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9);
    doc.text(params.subtitle, 32, 74);
  }

  autoTable(doc, {
    startY: params.subtitle ? 86 : 72,
    head: [params.columns.map((c) => c.header)],
    body: params.rows.map((r) =>
      params.columns.map((c) => {
        const val = r[c.key];
        return val === null || val === undefined ? "—" : String(val);
      })
    ),
    headStyles: {
      fillColor: [16, 43, 80],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [245, 247, 250],
    },
  });

  doc.save(params.filename.endsWith(".pdf") ? params.filename : `${params.filename}.pdf`);
}

export function downloadDocumentPdf(params: {
  filename: string;
  companyName: string;
  companyAddress?: string | null;
  companyTaxInfo?: string | null;
  documentType: "QUOTATION" | "INVOICE";
  documentNumber: string;
  issueDate: string;
  dueOrValidDate: string;
  clientName: string;
  clientAddress?: string | null;
  currency: string;
  items: Array<{
    description: string;
    quantity: string | number;
    unit: string;
    unitPrice: string | number;
    lineTotal: string | number;
  }>;
  subtotal: string;
  additionalCosts?: string;
  discountAmount?: string;
  taxRate: string;
  taxAmount: string;
  totalAmount: string;
  paymentTerms?: string | null;
  bankDetails?: string | null;
  notes?: string | null;
}): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const width = doc.internal.pageSize.getWidth();

  // Official corporate header
  doc.setFillColor(16, 43, 80);
  doc.rect(0, 0, width, 86, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(params.companyName.toUpperCase(), 36, 36);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (params.companyAddress) {
    doc.text(params.companyAddress, 36, 52);
  }
  if (params.companyTaxInfo) {
    doc.text(params.companyTaxInfo, 36, 66);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(params.documentType, width - 36, 40, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(params.documentNumber, width - 36, 58, { align: "right" });

  // Client & Dates metadata
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("BILL TO / CLIENT:", 36, 114);
  doc.setFont("helvetica", "normal");
  doc.text(params.clientName, 36, 130);
  if (params.clientAddress) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(params.clientAddress, 36, 144, { maxWidth: 260 });
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.text(`Issue Date: ${params.issueDate}`, width - 36, 114, { align: "right" });
  doc.text(
    `${params.documentType === "QUOTATION" ? "Valid Until" : "Due Date"}: ${params.dueOrValidDate}`,
    width - 36,
    130,
    { align: "right" }
  );
  doc.text(`Currency: ${params.currency}`, width - 36, 146, { align: "right" });

  autoTable(doc, {
    startY: 180,
    head: [["Description", "Qty", "Unit", "Unit Price", "Line Total"]],
    body: params.items.map((item) => [
      item.description,
      String(item.quantity),
      item.unit,
      `${params.currency} ${item.unitPrice}`,
      `${params.currency} ${item.lineTotal}`,
    ]),
    headStyles: {
      fillColor: [16, 43, 80],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    styles: { fontSize: 9 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 300;
  let y = finalY + 24;

  const summaryRows: Array<[string, string]> = [
    ["Subtotal", `${params.currency} ${params.subtotal}`],
  ];
  if (params.additionalCosts && Number(params.additionalCosts) > 0) {
    summaryRows.push(["Additional Costs", `${params.currency} ${params.additionalCosts}`]);
  }
  if (params.discountAmount && Number(params.discountAmount) > 0) {
    summaryRows.push(["Discount", `-${params.currency} ${params.discountAmount}`]);
  }
  summaryRows.push([`Tax (${params.taxRate}%)`, `${params.currency} ${params.taxAmount}`]);
  summaryRows.push(["TOTAL AMOUNT", `${params.currency} ${params.totalAmount}`]);

  for (const [label, val] of summaryRows) {
    const isTotal = label === "TOTAL AMOUNT";
    doc.setFont("helvetica", isTotal ? "bold" : "normal");
    doc.setFontSize(isTotal ? 11 : 9.5);
    doc.text(label, width - 210, y);
    doc.text(val, width - 36, y, { align: "right" });
    y += 18;
  }

  y += 12;
  if (params.paymentTerms) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Payment Terms:", 36, y);
    doc.setFont("helvetica", "normal");
    doc.text(params.paymentTerms, 36, y + 14, { maxWidth: width - 72 });
    y += 38;
  }

  if (params.bankDetails) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Official Remittance / Bank Details:", 36, y);
    doc.setFont("helvetica", "normal");
    doc.text(params.bankDetails, 36, y + 14, { maxWidth: width - 72 });
    y += 42;
  }

  if (params.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text("Notes:", 36, y);
    doc.setFont("helvetica", "normal");
    doc.text(params.notes, 36, y + 14, { maxWidth: width - 72 });
  }

  doc.save(params.filename.endsWith(".pdf") ? params.filename : `${params.filename}.pdf`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
