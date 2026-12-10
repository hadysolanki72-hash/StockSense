/**
 * StockSense Enterprise PDF & Document Export Engine
 *
 * Provides resilient, dual-layer PDF generation:
 * Layer 1: Authenticated API fetch from server ReportLab engine.
 * Layer 2: In-browser jsPDF client generator with Walkmart / StockSense branding,
 *          ensuring 100% reliability on Firebase Hosting, offline mode, and demo store.
 */

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { SaleTransaction, Product } from "./api";

/**
 * Triggers a native browser file download using a same-origin Blob URL.
 * Guarantees that the browser respects the .pdf extension and exact filename.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const safeFilename = filename.toLowerCase().endsWith(".pdf")
    ? filename
    : `${filename}.pdf`;

  const blobUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = blobUrl;
  a.download = safeFilename;
  a.setAttribute("download", safeFilename);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (document.body.contains(a)) {
      document.body.removeChild(a);
    }
    window.URL.revokeObjectURL(blobUrl);
  }, 1200);
}

/**
 * Triggers a text/csv file download using a same-origin Blob URL.
 */
export function triggerCsvDownload(csvContent: string, filename: string): void {
  const safeFilename = filename.toLowerCase().endsWith(".csv")
    ? filename
    : `${filename}.csv`;

  // UTF-8 BOM for Microsoft Excel compatibility
  const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
  const blobUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.style.display = "none";
  a.href = blobUrl;
  a.download = safeFilename;
  a.setAttribute("download", safeFilename);
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (document.body.contains(a)) {
      document.body.removeChild(a);
    }
    window.URL.revokeObjectURL(blobUrl);
  }, 1200);
}

/**
 * Client-Side Professional Invoice PDF Generator
 * Built with jsPDF & AutoTable for instant, offline-capable, authentic tax receipts.
 */
export function generateClientInvoicePdf(
  sale: SaleTransaction,
  storeName: string = "Walkmart Supermarket"
): Blob {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Primary Palette
  const primaryColor: [number, number, number] = [67, 56, 202]; // #4338CA
  const secondaryColor: [number, number, number] = [30, 41, 59]; // #1E293B
  const mutedColor: [number, number, number] = [100, 116, 139]; // #64748B
  const accentGreen: [number, number, number] = [16, 185, 129]; // #10B981

  // Top Accent Bar
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, pageWidth, 4, "F");

  // Header Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...primaryColor);
  doc.text(storeName.toUpperCase(), 14, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...mutedColor);
  doc.text("StockSense Autonomous Multi-Tenant Retail OS", 14, 23);
  doc.text("GSTIN / Tax ID: 24AAACW8712P1ZV | Reg. Office: Surat, Gujarat", 14, 27);

  // Invoice Badge on Top Right
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(pageWidth - 68, 11, 54, 18, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.text("OFFICIAL TAX INVOICE", pageWidth - 41, 17, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...secondaryColor);
  doc.text(sale.invoice_number, pageWidth - 41, 24, { align: "center" });

  // Divider Line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(14, 32, pageWidth - 14, 32);

  // Metadata Card Block (2 Columns)
  const metaY = 38;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, metaY, pageWidth - 28, 24, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text("INVOICE DATE & TIME", 18, metaY + 6);
  doc.text("CASHIER / TERMINAL", 74, metaY + 6);
  doc.text("PAYMENT METHOD", 126, metaY + 6);
  doc.text("LEDGER STATUS", 168, metaY + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...secondaryColor);

  const formattedDate = new Date(sale.created_at).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
  doc.text(formattedDate, 18, metaY + 12);
  doc.text(sale.cashier_name || "Authorized Cashier", 74, metaY + 12);
  doc.text(sale.payment_method || "CASH", 126, metaY + 12);

  // Status Badge
  doc.setTextColor(...accentGreen);
  doc.text(sale.status || "COMPLETED", 168, metaY + 12);

  // Customer line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text(
    `Billed To: ${sale.customer_name || "Walk-in Retail Customer"} | Tender Type: Recorded Register`,
    18,
    metaY + 19
  );

  // Table of Items
  const items = sale.items || [];
  const tableRows = items.map((item, index) => {
    const qty = item.quantity || 1;
    const unitPrice = item.unit_price_at_sale || 0;
    const discount = item.line_discount || 0;
    const lineTotal = item.line_total || (unitPrice * qty - discount);

    return [
      String(index + 1),
      item.product_name_snapshot || "Retail Product",
      item.sku_snapshot || "-",
      String(qty),
      `Rs. ${unitPrice.toFixed(2)}`,
      discount > 0 ? `Rs. ${discount.toFixed(2)}` : "-",
      `Rs. ${lineTotal.toFixed(2)}`,
    ];
  });

  // If no items were populated, include a summary row
  if (tableRows.length === 0) {
    tableRows.push([
      "1",
      "Retail Sale Item Snapshot",
      "SKU-WALKMART",
      "1",
      `Rs. ${sale.subtotal.toFixed(2)}`,
      "-",
      `Rs. ${sale.total_amount.toFixed(2)}`,
    ]);
  }

  autoTable(doc, {
    startY: metaY + 28,
    head: [["#", "Item Description", "SKU / Barcode", "Qty", "Unit Price", "Discount", "Line Total"]],
    body: tableRows,
    theme: "striped",
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      halign: "left",
      cellPadding: 3,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 41, 59],
      cellPadding: 2.8,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 32 },
      3: { cellWidth: 14, halign: "center" },
      4: { cellWidth: 24, halign: "right" },
      5: { cellWidth: 20, halign: "right" },
      6: { cellWidth: 26, halign: "right" },
    },
    styles: {
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    margin: { left: 14, right: 14 },
  });

  // Financial Breakdown Totals Box
  const finalY = (doc as any).lastAutoTable ? (doc as any).lastAutoTable.finalY + 6 : 140;

  // Right-aligned Financial Card
  const boxWidth = 80;
  const boxX = pageWidth - 14 - boxWidth;
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(boxX, finalY, boxWidth, 34, 2, 2, "F");
  doc.setDrawColor(226, 232, 240);
  doc.rect(boxX, finalY, boxWidth, 34, "S");

  let currY = finalY + 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text("Taxable Subtotal:", boxX + 6, currY);
  doc.setTextColor(...secondaryColor);
  doc.text(`Rs. ${sale.subtotal.toFixed(2)}`, boxX + boxWidth - 6, currY, { align: "right" });

  currY += 5.5;
  if (sale.discount_total > 0) {
    doc.setTextColor(...mutedColor);
    doc.text("Bill Discount:", boxX + 6, currY);
    doc.setTextColor(239, 68, 68);
    doc.text(`-Rs. ${sale.discount_total.toFixed(2)}`, boxX + boxWidth - 6, currY, { align: "right" });
    currY += 5.5;
  }

  const taxLabel = `GST (${sale.tax_rate_snapshot || 18}%):`;
  doc.setTextColor(...mutedColor);
  doc.text(taxLabel, boxX + 6, currY);
  doc.setTextColor(...secondaryColor);
  doc.text(`Rs. ${sale.tax_total.toFixed(2)}`, boxX + boxWidth - 6, currY, { align: "right" });

  currY += 6;
  doc.setDrawColor(203, 213, 225);
  doc.line(boxX + 4, currY - 2, boxX + boxWidth - 4, currY - 2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...primaryColor);
  doc.text("Grand Total:", boxX + 6, currY + 3);
  doc.text(`Rs. ${sale.total_amount.toFixed(2)}`, boxX + boxWidth - 6, currY + 3, { align: "right" });

  // Guarantee / Legal Note on Bottom Left
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...mutedColor);
  doc.text("TERMS & CONDITIONS", 14, finalY + 8);
  doc.text("1. All items sold are subject to standard merchant return policy.", 14, finalY + 13);
  doc.text("2. Credit notes will be issued for approved returns upon receipt inspection.", 14, finalY + 17);
  doc.text("3. This is a computer generated invoice and requires no physical signature.", 14, finalY + 21);
  doc.text("4. Immutable ledger transaction ID: " + sale.id, 14, finalY + 25);

  // Bottom Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...mutedColor);
  doc.text(
    `StockSense Cloud POS • Generated on ${new Date().toISOString()} • Page 1 of 1`,
    pageWidth / 2,
    pageHeight - 7,
    { align: "center" }
  );

  return doc.output("blob");
}

/**
 * Universal Invoice Downloader
 * 1. Tries to fetch server-side ReportLab PDF.
 * 2. If server returns non-PDF or fails (cross-origin / offline / demo), generates client-side PDF.
 * 3. Triggers download strictly as a .pdf file with proper invoice name.
 */
export async function downloadInvoicePdf(
  sale: SaleTransaction,
  apiUrlBase: string = "http://localhost:8000/api/v1",
  token?: string | null,
  tenantId?: string | null,
  storeName?: string
): Promise<void> {
  const safeInv = String(sale.invoice_number || sale.id).replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `Invoice_${safeInv}.pdf`;

  // Step 1: Try server PDF if API is reachable
  try {
    const q = new URLSearchParams();
    if (token) q.set("token", token);
    if (tenantId) q.set("tenant_id", tenantId);
    const queryString = q.toString();
    const endpoint = `${apiUrlBase}/sales/${sale.id}/invoice.pdf${queryString ? `?${queryString}` : ""}`;

    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (tenantId) headers["X-Tenant-ID"] = tenantId;

    const res = await fetch(endpoint, {
      method: "GET",
      headers,
    });

    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      const blob = await res.blob();
      // Verify valid PDF payload
      if (blob.size > 200 && (contentType.includes("pdf") || blob.type.includes("pdf"))) {
        const strictlyTypedPdfBlob = new Blob([blob], { type: "application/pdf" });
        triggerBlobDownload(strictlyTypedPdfBlob, filename);
        return;
      }
    }
  } catch (err) {
    console.warn("[StockSense] Server PDF download bypassed, generating client PDF:", err);
  }

  // Step 2: Fallback to high-fidelity client-side PDF generator
  const clientBlob = generateClientInvoicePdf(sale, storeName || "Walkmart Supermarket");
  triggerBlobDownload(clientBlob, filename);
}

/**
 * Client-Side Sales Ledger PDF Report Generator
 */
export function generateClientSalesPdf(
  sales: SaleTransaction[],
  fromDate?: string,
  toDate?: string,
  storeName: string = "Walkmart Supermarket"
): Blob {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const primaryColor: [number, number, number] = [67, 56, 202]; // #4338CA
  const secondaryColor: [number, number, number] = [30, 41, 59]; // #1E293B
  const mutedColor: [number, number, number] = [100, 116, 139]; // #64748B

  // Top Accent Bar
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, pageWidth, 4, "F");

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...primaryColor);
  doc.text(storeName.toUpperCase() + " — SALES LEDGER REPORT", 14, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...mutedColor);
  const dateRangeStr =
    fromDate || toDate
      ? `Date Filter: ${fromDate || "Beginning"} to ${toDate || "Present"}`
      : "Full Historical Transaction Ledger Snapshot";
  doc.text(`Generated on ${new Date().toLocaleString()} | ${dateRangeStr}`, 14, 21);

  // Summary Metrics Banner
  const totalRevenue = sales.reduce((acc, s) => acc + (s.total_amount || 0), 0);
  const totalTax = sales.reduce((acc, s) => acc + (s.tax_total || 0), 0);
  const completedCount = sales.filter((s) => s.status === "COMPLETED").length;

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 25, pageWidth - 28, 14, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text("TOTAL TRANSACTIONS", 20, 31);
  doc.text("COMPLETED SALES", 75, 31);
  doc.text("TOTAL TAX (GST)", 135, 31);
  doc.text("GROSS REVENUE", 195, 31);

  doc.setFontSize(10);
  doc.setTextColor(...secondaryColor);
  doc.text(String(sales.length), 20, 36);
  doc.text(String(completedCount), 75, 36);
  doc.text(`Rs. ${totalTax.toFixed(2)}`, 135, 36);
  doc.setTextColor(...primaryColor);
  doc.text(`Rs. ${totalRevenue.toFixed(2)}`, 195, 36);

  // Table
  const tableRows = sales.map((s, idx) => [
    String(idx + 1),
    s.invoice_number,
    new Date(s.created_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" }),
    s.cashier_name || "Cashier",
    s.payment_method || "CASH",
    `Rs. ${s.subtotal.toFixed(2)}`,
    s.discount_total > 0 ? `Rs. ${s.discount_total.toFixed(2)}` : "-",
    `Rs. ${s.tax_total.toFixed(2)}`,
    `Rs. ${s.total_amount.toFixed(2)}`,
    s.status,
  ]);

  autoTable(doc, {
    startY: 43,
    head: [["#", "Invoice #", "Date & Time", "Cashier", "Method", "Subtotal", "Discount", "Tax", "Net Total", "Status"]],
    body: tableRows,
    theme: "striped",
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: 2.5,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 26 },
      2: { cellWidth: 32 },
      3: { cellWidth: 30 },
      4: { cellWidth: 18 },
      5: { cellWidth: 24, halign: "right" },
      6: { cellWidth: 20, halign: "right" },
      7: { cellWidth: 22, halign: "right" },
      8: { cellWidth: 26, halign: "right" },
      9: { cellWidth: 22, halign: "center" },
    },
    margin: { left: 14, right: 14 },
  });

  return doc.output("blob");
}

/**
 * Client-Side Inventory Valuation PDF Report Generator
 */
export function generateClientInventoryPdf(
  products: Product[],
  storeName: string = "Walkmart Supermarket"
): Blob {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const primaryColor: [number, number, number] = [67, 56, 202]; // #4338CA
  const secondaryColor: [number, number, number] = [30, 41, 59]; // #1E293B
  const mutedColor: [number, number, number] = [100, 116, 139]; // #64748B

  // Top Accent Bar
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, pageWidth, 4, "F");

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...primaryColor);
  doc.text(storeName.toUpperCase() + " — INVENTORY VALUATION REPORT", 14, 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...mutedColor);
  doc.text(
    `Live Stock Valuation Snapshot | Generated on ${new Date().toLocaleString()}`,
    14,
    21
  );

  // Metrics Banner
  const totalItems = products.length;
  const totalStockQty = products.reduce((acc, p) => acc + (p.stock_quantity || 0), 0);
  const totalRetailVal = products.reduce((acc, p) => acc + (p.unit_price * (p.stock_quantity || 0)), 0);
  const totalCostVal = products.reduce((acc, p) => acc + ((p.cost_price || p.unit_price * 0.8) * (p.stock_quantity || 0)), 0);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 25, pageWidth - 28, 14, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...mutedColor);
  doc.text("TOTAL SKUs", 20, 31);
  doc.text("TOTAL UNITS IN STOCK", 75, 31);
  doc.text("ESTIMATED COST VALUE", 140, 31);
  doc.text("TOTAL RETAIL VALUE", 205, 31);

  doc.setFontSize(10);
  doc.setTextColor(...secondaryColor);
  doc.text(String(totalItems), 20, 36);
  doc.text(String(totalStockQty), 75, 36);
  doc.text(`Rs. ${totalCostVal.toFixed(2)}`, 140, 36);
  doc.setTextColor(...primaryColor);
  doc.text(`Rs. ${totalRetailVal.toFixed(2)}`, 205, 36);

  // Table
  const tableRows = products.map((p, idx) => {
    const retailVal = p.unit_price * p.stock_quantity;
    const costVal = (p.cost_price ?? p.unit_price * 0.8) * p.stock_quantity;
    const status =
      p.stock_quantity === 0
        ? "Out of Stock"
        : p.stock_quantity <= p.reorder_threshold
        ? "Low Stock"
        : "In Stock";

    return [
      String(idx + 1),
      p.sku,
      p.name,
      p.category_name || "General",
      String(p.stock_quantity),
      `Rs. ${p.unit_price.toFixed(2)}`,
      p.cost_price !== undefined && p.cost_price !== null ? `Rs. ${p.cost_price.toFixed(2)}` : "-",
      `Rs. ${costVal.toFixed(2)}`,
      `Rs. ${retailVal.toFixed(2)}`,
      status,
    ];
  });

  autoTable(doc, {
    startY: 43,
    head: [["#", "SKU", "Product Name", "Category", "Qty", "Retail Price", "Cost Price", "Cost Value", "Retail Value", "Status"]],
    body: tableRows,
    theme: "striped",
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: 2.5,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59],
      cellPadding: 2.2,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 26 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 26 },
      4: { cellWidth: 14, halign: "center" },
      5: { cellWidth: 22, halign: "right" },
      6: { cellWidth: 22, halign: "right" },
      7: { cellWidth: 24, halign: "right" },
      8: { cellWidth: 24, halign: "right" },
      9: { cellWidth: 22, halign: "center" },
    },
    margin: { left: 14, right: 14 },
  });

  return doc.output("blob");
}

/**
 * Universal Sales Report Downloader (PDF & CSV)
 */
export async function downloadSalesReport(
  type: "pdf" | "csv",
  sales: SaleTransaction[],
  fromDate?: string,
  toDate?: string,
  apiUrlBase: string = "http://localhost:8000/api/v1",
  token?: string | null,
  tenantId?: string | null,
  storeName?: string
): Promise<void> {
  const filename = `Sales_Report_${new Date().toISOString().slice(0, 10)}.${type}`;

  // Try server first
  try {
    const q = new URLSearchParams();
    if (fromDate) q.set("from_date", fromDate);
    if (toDate) q.set("to_date", toDate);
    if (token) q.set("token", token);
    if (tenantId) q.set("tenant_id", tenantId);
    const url = `${apiUrlBase}/reports/sales.${type}?${q.toString()}`;

    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (tenantId) headers["X-Tenant-ID"] = tenantId;

    const res = await fetch(url, { headers });
    if (res.ok) {
      const blob = await res.blob();
      if (blob.size > 200) {
        triggerBlobDownload(new Blob([blob], { type: type === "pdf" ? "application/pdf" : "text/csv" }), filename);
        return;
      }
    }
  } catch (err) {
    console.warn("[StockSense] Server sales report fetch bypassed; generating on client:", err);
  }

  // Client fallback
  if (type === "pdf") {
    const blob = generateClientSalesPdf(sales, fromDate, toDate, storeName);
    triggerBlobDownload(blob, filename);
  } else {
    const rows = [
      ["Invoice Number", "Date & Time", "Cashier", "Payment Method", "Subtotal", "Discount", "Tax", "Grand Total", "Status", "Customer Name"],
      ...sales.map((s) => [
        `"${s.invoice_number}"`,
        `"${s.created_at}"`,
        `"${s.cashier_name || "Cashier"}"`,
        `"${s.payment_method}"`,
        s.subtotal.toFixed(2),
        s.discount_total.toFixed(2),
        s.tax_total.toFixed(2),
        s.total_amount.toFixed(2),
        `"${s.status}"`,
        `"${s.customer_name || ""}"`,
      ]),
    ];
    const csvContent = rows.map((r) => r.join(",")).join("\n");
    triggerCsvDownload(csvContent, filename);
  }
}

/**
 * Universal Inventory Report Downloader (PDF & CSV)
 */
export async function downloadInventoryReport(
  type: "pdf" | "csv",
  products: Product[],
  apiUrlBase: string = "http://localhost:8000/api/v1",
  token?: string | null,
  tenantId?: string | null,
  storeName?: string
): Promise<void> {
  const filename = `Inventory_Report_${new Date().toISOString().slice(0, 10)}.${type}`;

  // Try server first
  try {
    const q = new URLSearchParams();
    if (token) q.set("token", token);
    if (tenantId) q.set("tenant_id", tenantId);
    const url = `${apiUrlBase}/reports/inventory.${type}${q.toString() ? `?${q.toString()}` : ""}`;

    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (tenantId) headers["X-Tenant-ID"] = tenantId;

    const res = await fetch(url, { headers });
    if (res.ok) {
      const blob = await res.blob();
      if (blob.size > 200) {
        triggerBlobDownload(new Blob([blob], { type: type === "pdf" ? "application/pdf" : "text/csv" }), filename);
        return;
      }
    }
  } catch (err) {
    console.warn("[StockSense] Server inventory report fetch bypassed; generating on client:", err);
  }

  // Client fallback
  if (type === "pdf") {
    const blob = generateClientInventoryPdf(products, storeName);
    triggerBlobDownload(blob, filename);
  } else {
    const rows = [
      ["SKU", "Product Name", "Category", "Selling Price", "Cost Price", "Stock Quantity", "Reorder Threshold", "Status"],
      ...products.map((p) => [
        `"${p.sku}"`,
        `"${p.name.replace(/"/g, '""')}"`,
        `"${p.category_name || "General"}"`,
        p.unit_price.toFixed(2),
        p.cost_price !== undefined && p.cost_price !== null ? p.cost_price.toFixed(2) : "n/a",
        String(p.stock_quantity),
        String(p.reorder_threshold),
        `"${p.stock_status}"`,
      ]),
    ];
    const csvContent = rows.map((r) => r.join(",")).join("\n");
    triggerCsvDownload(csvContent, filename);
  }
}
