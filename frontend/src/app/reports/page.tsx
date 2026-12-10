"use client";

import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  FileText,
  Calendar,
  Download,
  Boxes,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";

import { downloadSalesReport, downloadInventoryReport } from "@/lib/pdf-generator";

export default function ReportsPage() {
  const { activeTenant } = useAuth();

  const [salesFrom, setSalesFrom] = useState("");
  const [salesTo, setSalesTo] = useState("");
  const [downloadingType, setDownloadingType] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000)
      .toISOString()
      .split("T")[0];
    setSalesFrom(thirtyDaysAgo);
    setSalesTo(today);
  }, []);

  const handleDownloadSales = async (type: "pdf" | "csv") => {
    try {
      setDownloadingType(`sales_${type}`);
      const salesRes = await api.sales.list({ size: 200, from_date: salesFrom, to_date: salesTo });
      const sales = salesRes.items || [];
      const token = typeof window !== "undefined" ? localStorage.getItem("stocksense_token") : null;
      await downloadSalesReport(
        type,
        sales,
        salesFrom,
        salesTo,
        "http://localhost:8000/api/v1",
        token,
        activeTenant?.tenant_id,
        activeTenant?.tenant_name
      );
    } catch (err: any) {
      alert(err?.message || "Failed to download sales report.");
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadInventory = async (type: "pdf" | "csv") => {
    try {
      setDownloadingType(`inv_${type}`);
      const prodRes = await api.products.list({ size: 500 });
      const prods = prodRes.items || [];
      const token = typeof window !== "undefined" ? localStorage.getItem("stocksense_token") : null;
      await downloadInventoryReport(
        type,
        prods,
        "http://localhost:8000/api/v1",
        token,
        activeTenant?.tenant_id,
        activeTenant?.tenant_name
      );
    } catch (err: any) {
      alert(err?.message || "Failed to download inventory report.");
    } finally {
      setDownloadingType(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Regulatory Reporting &amp; Exports
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Generate audit-compliant CSV spreadsheets and ReportLab PDF documents
            </p>
          </div>
        </div>

        {/* Reports Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Sales Transaction Report */}
          <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-accent-subtle text-accent flex items-center justify-center mb-4 border border-accent/20">
                <Receipt className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-text">Sales Transaction Report</h2>
              <p className="text-xs text-text-muted mt-1">
                Full chronological ledger of invoice numbers, cashier identities, taxes, discounts,
                payment tenders, and line totals within the specified date window.
              </p>

              {/* Date Filters */}
              <div className="mt-5 grid grid-cols-2 gap-3 p-3 rounded-xl bg-surface-subtle border border-border">
                <div>
                  <label className="block text-[11px] font-semibold text-text-muted uppercase mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={salesFrom}
                    onChange={(e) => setSalesFrom(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-surface border border-border-strong rounded-lg text-xs font-medium text-text focus:ring-2 focus:ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-text-muted uppercase mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={salesTo}
                    onChange={(e) => setSalesTo(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-surface border border-border-strong rounded-lg text-xs font-medium text-text focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
              <Button
                variant="secondary"
                className="flex-1 font-semibold"
                icon={<FileSpreadsheet className="w-4 h-4 text-success-text" />}
                onClick={() => handleDownloadSales("csv")}
                disabled={downloadingType === "sales_csv"}
              >
                {downloadingType === "sales_csv" ? "Exporting CSV..." : "Export CSV"}
              </Button>

              <Button
                variant="primary"
                className="flex-1 font-semibold"
                icon={<FileText className="w-4 h-4" />}
                onClick={() => handleDownloadSales("pdf")}
                disabled={downloadingType === "sales_pdf"}
              >
                {downloadingType === "sales_pdf" ? "Downloading PDF..." : "Download ReportLab PDF"}
              </Button>
            </div>
          </div>

          {/* Card 2: Inventory Valuation Report */}
          <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div>
              <div className="w-10 h-10 rounded-xl bg-accent-subtle text-accent flex items-center justify-center mb-4 border border-accent/20">
                <Boxes className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-text">
                Inventory Valuation &amp; Stock Report
              </h2>
              <p className="text-xs text-text-muted mt-1">
                Complete catalog snapshot including SKU codes, active stock quantities, unit retail prices,
                cost valuations, reorder thresholds, and current stock status.
              </p>

              <div className="mt-5 p-3.5 rounded-xl bg-accent-subtle border border-accent/20 text-xs text-accent-text">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Live Snapshot Engine
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-text-secondary">
                  Reflects the exact current inventory level at the time of report generation, including
                  cost margins (owner authorized).
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-border flex flex-col sm:flex-row gap-3">
              <Button
                variant="secondary"
                className="flex-1 font-semibold"
                icon={<FileSpreadsheet className="w-4 h-4 text-success-text" />}
                onClick={() => handleDownloadInventory("csv")}
                disabled={downloadingType === "inv_csv"}
              >
                {downloadingType === "inv_csv" ? "Exporting CSV..." : "Export CSV"}
              </Button>

              <Button
                variant="primary"
                className="flex-1 font-semibold"
                icon={<FileText className="w-4 h-4" />}
                onClick={() => handleDownloadInventory("pdf")}
                disabled={downloadingType === "inv_pdf"}
              >
                {downloadingType === "inv_pdf" ? "Downloading PDF..." : "Download ReportLab PDF"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
