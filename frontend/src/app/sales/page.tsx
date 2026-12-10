"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  Search,
  Eye,
  RotateCcw,
  FileDown,
  Printer,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { api, SaleTransaction } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";

export default function SalesPage() {
  const queryClient = useQueryClient();
  const { activeTenant } = useAuth();
  const isOwner = activeTenant?.role === "OWNER";

  // Selected Sale for Details or Refund
  const [selectedSale, setSelectedSale] = useState<SaleTransaction | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [restockStock, setRestockStock] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const handleDownloadPdf = async (sale: SaleTransaction) => {
    try {
      setDownloadingPdfId(sale.id);
      await api.sales.downloadInvoicePdf(sale, sale.invoice_number, activeTenant?.tenant_name);
    } catch (err: any) {
      alert(err?.message || "Failed to download invoice PDF.");
    } finally {
      setDownloadingPdfId(null);
    }
  };

  // Queries
  const { data: salesData, isLoading } = useQuery({
    queryKey: ["sales-history", activeTenant?.tenant_id],
    queryFn: () => api.sales.list({ size: 50 }),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // Refund Mutation
  const refundMutation = useMutation({
    mutationFn: async () => {
      if (!selectedSale) return;
      return api.sales.refund(selectedSale.id, refundReason, restockStock);
    },
    onSuccess: () => {
      setIsRefundOpen(false);
      setRefundReason("");
      queryClient.invalidateQueries({ queryKey: ["sales-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-activities"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-products"] });
      alert("Refund successfully processed and stock returned to ledger!");
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || "Failed to process refund.");
    },
  });

  const openDetail = async (sale: SaleTransaction) => {
    try {
      const full = await api.sales.get(sale.id);
      setSelectedSale(full);
      setIsDetailOpen(true);
    } catch {
      setSelectedSale(sale);
      setIsDetailOpen(true);
    }
  };

  const openRefund = (sale: SaleTransaction) => {
    setSelectedSale(sale);
    setRefundReason("");
    setRestockStock(true);
    setErrorMsg(null);
    setIsRefundOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Sales &amp; Transaction Ledger
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Immutable receipt history &bull; {salesData?.total || 0} recorded invoices &bull;{" "}
              {isOwner ? "Owner (All Store Sales)" : "Cashier (Own Sales Only - Decision D5)"}
            </p>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-table">
              <thead className="bg-surface-subtle border-b border-border text-text-muted text-overline font-semibold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Cashier</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Tax</th>
                  <th className="py-3 px-4 text-right">Discount</th>
                  <th className="py-3 px-4 text-right">Total Net</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-text-muted">
                      Loading transaction ledger...
                    </td>
                  </tr>
                ) : !salesData?.items?.length ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-text-muted">
                      No sales recorded in the ledger yet. Launch POS to ring up your first sale!
                    </td>
                  </tr>
                ) : (
                  salesData.items.map((sale) => (
                    <tr key={sale.id} className="hover:bg-surface-subtle transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-accent-text">
                        {sale.invoice_number}
                      </td>

                      <td className="py-3.5 px-4 text-text-muted">
                        {new Date(sale.created_at).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-text">
                        {sale.cashier_name || "Staff Cashier"}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-xs px-2 py-0.5 rounded bg-surface-subtle border border-border text-text">
                          {sale.payment_method}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right tabular text-text-secondary">
                        ₹{sale.tax_total.toFixed(2)}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular text-text-secondary">
                        {sale.discount_total > 0 ? `-₹${sale.discount_total.toFixed(2)}` : "—"}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold tabular text-text">
                        ₹{sale.total_amount.toFixed(2)}
                      </td>

                      {/* §6 Sales badge: Completed -> Success, Partial -> Warning, Refunded -> Danger */}
                      <td className="py-3.5 px-4 text-center">
                        <Badge
                          variant={
                            sale.status === "COMPLETED"
                              ? "sale"
                              : sale.status === "REFUNDED"
                              ? "refund"
                              : "partial"
                          }
                        >
                          {sale.status === "COMPLETED"
                            ? "Completed"
                            : sale.status === "REFUNDED"
                            ? "Refunded"
                            : "Partial"}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(sale)}
                          disabled={downloadingPdfId === sale.id}
                          title="Download Official Invoice PDF"
                          className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle hover:text-accent-text text-text-secondary transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <FileDown className={`w-3.5 h-3.5 ${downloadingPdfId === sale.id ? "animate-bounce text-accent" : ""}`} />
                        </button>

                        <button
                          onClick={() => openDetail(sale)}
                          title="View Invoice Detail"
                          className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle hover:text-accent-text text-text-secondary transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {isOwner && sale.status === "COMPLETED" && (
                          <button
                            onClick={() => openRefund(sale)}
                            title="Process Refund"
                            className="p-1.5 rounded-lg border border-border hover:bg-danger-bg hover:text-danger-text text-text-secondary transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Invoice Detail Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={`Invoice: ${selectedSale?.invoice_number}`}
        description="Detailed line items and tax breakdown snapshot"
        maxWidth="lg"
      >
        {selectedSale && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-surface-subtle border border-border">
              <div>
                <span className="text-text-muted">Date:</span>
                <div className="font-semibold text-text">
                  {new Date(selectedSale.created_at).toLocaleDateString()}
                </div>
              </div>
              <div>
                <span className="text-text-muted">Payment:</span>
                <div className="font-semibold text-text">{selectedSale.payment_method}</div>
              </div>
              <div>
                <span className="text-text-muted">Customer:</span>
                <div className="font-semibold text-text truncate">
                  {selectedSale.customer_name || "Walk-in"}
                </div>
              </div>
              <div>
                <span className="text-text-muted">Status:</span>
                <div>
                  <Badge
                    variant={
                      selectedSale.status === "COMPLETED"
                        ? "sale"
                        : selectedSale.status === "REFUNDED"
                        ? "refund"
                        : "partial"
                    }
                    size="sm"
                  >
                    {selectedSale.status}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Line items table */}
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-surface-subtle border-b border-border font-semibold text-text-muted">
                  <tr>
                    <th className="py-2 px-3">Item Snapshot</th>
                    <th className="py-2 px-3 text-center">Qty</th>
                    <th className="py-2 px-3 text-right">Unit Price</th>
                    <th className="py-2 px-3 text-right">Line Disc.</th>
                    <th className="py-2 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {selectedSale.items?.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-medium text-text">
                        {item.product_name_snapshot}
                      </td>
                      <td className="py-2.5 px-3 text-center tabular">{item.quantity}</td>
                      <td className="py-2.5 px-3 text-right tabular">
                        ₹{item.unit_price_at_sale.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular text-text-muted">
                        {item.line_discount ? `₹${item.line_discount.toFixed(2)}` : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular text-text">
                        ₹{item.line_total.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Total breakdown */}
            <div className="p-3 bg-surface-subtle rounded-xl border border-border space-y-1 text-right">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal:</span>
                <span className="tabular font-medium">₹{selectedSale.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-text-secondary">
                <span>Tax:</span>
                <span className="tabular font-medium">₹{selectedSale.tax_total.toFixed(2)}</span>
              </div>
              {selectedSale.discount_total > 0 && (
                <div className="flex justify-between text-danger-text">
                  <span>Discount:</span>
                  <span className="tabular font-medium">-₹{selectedSale.discount_total.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm text-text pt-1 border-t border-border">
                <span>Grand Total:</span>
                <span className="tabular text-accent-text">
                  ₹{selectedSale.total_amount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={<FileDown className="w-4 h-4" />}
                onClick={() => handleDownloadPdf(selectedSale)}
                disabled={downloadingPdfId === selectedSale.id}
              >
                {downloadingPdfId === selectedSale.id ? "Downloading PDF..." : "Download PDF"}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setIsDetailOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Process Refund Modal */}
      <Modal
        isOpen={isRefundOpen}
        onClose={() => setIsRefundOpen(false)}
        title="Issue Official Ledger Refund"
        description="Append compensating refund entry per Decision D6"
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-danger-text">
              {errorMsg}
            </div>
          )}

          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="font-bold tabular text-text">Refund Amount: ₹{selectedSale?.total_amount.toFixed(2)}</div>
            <p className="text-[11px] text-text-muted mt-1">
              Per Decision D6, original sale rows are immutable. A compensating refund transaction will be appended to the ledger.
            </p>
          </div>

          <div>
            <label className="block font-semibold uppercase tracking-wider mb-1 text-text">
              Audit Reason (Required)
            </label>
            <input
              type="text"
              placeholder="e.g. Customer returned unopened goods within 7 days"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              className="w-full px-3 py-2 bg-surface border border-border-strong rounded-lg focus:ring-2 focus:ring-accent text-text placeholder:text-text-muted"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="restock"
              checked={restockStock}
              onChange={(e) => setRestockStock(e.target.checked)}
              className="w-4 h-4 text-accent rounded-sm"
            />
            <label htmlFor="restock" className="font-medium cursor-pointer text-text">
              Return items back to available inventory stock
            </label>
          </div>

          {/* §5.2 High-stakes Issue Refund button uses variant="danger-high" (#B91C1C) */}
          <div className="pt-3 flex gap-3">
            <Button
              variant="secondary"
              className="w-1/3"
              onClick={() => setIsRefundOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger-high"
              className="w-2/3"
              disabled={refundReason.trim().length < 3}
              isLoading={refundMutation.isPending}
              onClick={() => refundMutation.mutate()}
            >
              Confirm Refund
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
