"use client";

import React, { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Barcode,
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  Printer,
  FileDown,
  AlertCircle,
  CreditCard,
  Banknote,
  QrCode,
  Store,
  RefreshCw,
} from "lucide-react";
import { api, Product, CartItem, SaleTransaction, TenantSettings } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";

export default function POSPage() {
  const queryClient = useQueryClient();
  const { activeTenant, user } = useAuth();
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // States
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wholeBillDiscount, setWholeBillDiscount] = useState<number>(0);
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "UPI">("CASH");
  const [cashTendered, setCashTendered] = useState<string>("");

  // Modals & Feedback
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState<SaleTransaction | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const handleDownloadCompletedPdf = async () => {
    if (!completedSale) return;
    try {
      setIsDownloadingPdf(true);
      await api.sales.downloadInvoicePdf(completedSale.id, completedSale.invoice_number);
    } catch (err: any) {
      alert(err?.message || "Failed to download invoice PDF");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Load Tenant Settings for Tax & Currency
  const { data: settings } = useQuery<TenantSettings>({
    queryKey: ["tenant-settings", activeTenant?.tenant_id],
    queryFn: () => api.business.getSettings(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // Load Active Products Catalog for fast search / scan
  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ["pos-products", activeTenant?.tenant_id, searchQuery],
    queryFn: () => api.products.list({ size: 100, q: searchQuery, is_active: true }),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // Keep barcode search focused
  useEffect(() => {
    barcodeInputRef.current?.focus();
  }, [cart, isCheckoutOpen, isSuccessOpen]);

  // Keyboard shortcut listener: Enter to add single search result, F2 to open checkout
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2" && cart.length > 0) {
        e.preventDefault();
        setIsCheckoutOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cart]);

  // Cart operations
  const addToCart = (product: Product) => {
    if (product.stock_quantity <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) {
          alert(`Cannot add more. Current stock limit is ${product.stock_quantity}.`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1, line_discount: 0 }];
    });
    setSearchQuery("");
    barcodeInputRef.current?.focus();
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            if (newQty > item.product.stock_quantity) {
              alert(`Cannot exceed stock limit (${item.product.stock_quantity}).`);
              return item;
            }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setWholeBillDiscount(0);
    setCashTendered("");
    setCustomerName("");
  };

  // Financial Calculations
  const rawSubtotal = cart.reduce(
    (sum, item) => sum + item.product.unit_price * item.quantity,
    0
  );
  const lineDiscounts = cart.reduce((sum, item) => sum + (item.line_discount || 0), 0);
  const totalDiscount = lineDiscounts + wholeBillDiscount;
  const netAfterDiscount = Math.max(0, rawSubtotal - totalDiscount);

  const taxRate = settings?.tax_rate || 0;
  const taxInclusive = settings?.tax_inclusive || false;

  let taxAmount = 0;
  let grandTotal = netAfterDiscount;

  if (taxRate > 0) {
    if (taxInclusive) {
      taxAmount = netAfterDiscount - netAfterDiscount / (1 + taxRate / 100);
      grandTotal = netAfterDiscount;
    } else {
      taxAmount = netAfterDiscount * (taxRate / 100);
      grandTotal = netAfterDiscount + taxAmount;
    }
  }

  // Checkout Mutation with Idempotency Key
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const idempotencyKey = `pos_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      return api.sales.create(
        {
          items: cart.map((item) => ({
            product_id: item.product.id,
            quantity: item.quantity,
            line_discount: item.line_discount,
          })),
          payment_method: paymentMethod,
          whole_bill_discount: wholeBillDiscount,
          customer_name: customerName || undefined,
        },
        idempotencyKey
      );
    },
    onSuccess: (sale) => {
      setCompletedSale(sale);
      setIsCheckoutOpen(false);
      setIsSuccessOpen(true);
      clearCart();
      queryClient.invalidateQueries({ queryKey: ["pos-products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-activities"] });
    },
    onError: (err: any) => {
      setCheckoutError(err?.message || "Failed to finalize sale.");
    },
  });

  const changeDue = Math.max(0, (parseFloat(cashTendered) || 0) - grandTotal);

  return (
    <AppShell>
      <div className="h-[calc(100vh-8rem)] flex flex-col lg:flex-row gap-6">
        {/* Left Side: Barcode Scanner & Product Catalog */}
        <div className="flex-1 flex flex-col bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
          {/* Top Search & Barcode Input Bar */}
          <div className="p-4 border-b border-border bg-surface-subtle">
            <div className="relative">
              <Barcode className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-accent" />
              <input
                ref={barcodeInputRef}
                type="text"
                placeholder="Scan barcode or type SKU / product name... (Press Enter to add)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && productsData?.items?.length) {
                    addToCart(productsData.items[0]);
                  }
                }}
                className="w-full pl-10 pr-4 py-2.5 bg-surface border border-border-strong rounded-xl text-sm font-medium text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent shadow-2xs"
              />
            </div>
            <div className="flex items-center justify-between mt-2.5 text-xs text-text-muted">
              <span>Tip: Hardware scanners emit simulated keystrokes + Enter</span>
              <div className="flex items-center gap-1.5">
                <span>Shortcut:</span>
                <span className="bg-surface-subtle border border-border-strong text-text-secondary px-1.5 py-0.5 rounded font-mono text-[10px]">
                  F2
                </span>
                <span>to Charge</span>
              </div>
            </div>
          </div>

          {/* Product Quick-Pick Grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {productsLoading ? (
              <div className="py-12 text-center text-xs text-text-muted">Loading catalog items...</div>
            ) : !productsData?.items?.length ? (
              <div className="py-12 text-center text-xs text-text-muted">
                No matching active products found in inventory.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3">
                {productsData.items.map((prod) => {
                  const isOutOfStock = prod.stock_quantity <= 0;
                  const isLowStock = !isOutOfStock && prod.stock_quantity <= prod.reorder_threshold;

                  return (
                    <button
                      key={prod.id}
                      onClick={() => addToCart(prod)}
                      disabled={isOutOfStock}
                      className={`p-3 rounded-xl border text-left transition-all group cursor-pointer shadow-2xs flex flex-col justify-between ${
                        isOutOfStock
                          ? "opacity-50 border-border bg-surface-subtle cursor-not-allowed"
                          : "border-border bg-surface hover:border-accent/40 hover:bg-accent-subtle active:scale-[0.98]"
                      }`}
                    >
                      <div>
                        {/* Top row: SKU on left, Stock Badge on right */}
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <span className="text-[10px] font-mono font-semibold text-text-muted uppercase truncate">
                            {prod.sku}
                          </span>
                          <Badge
                            variant={
                              isOutOfStock
                                ? "out_of_stock"
                                : isLowStock
                                ? "low_stock"
                                : "in_stock"
                            }
                            size="sm"
                            className="text-[10px] px-1.5 py-0.5"
                          >
                            {isOutOfStock
                              ? "✕ Out of Stock"
                              : isLowStock
                              ? `▲ ${prod.stock_quantity} left`
                              : `● ${prod.stock_quantity} in stock`}
                          </Badge>
                        </div>
                        <div className="text-pos-item text-text line-clamp-2 mt-0.5 group-hover:text-accent-text min-h-[2.5rem]">
                          {prod.name}
                        </div>
                      </div>
                      {/* Bottom row: Price and Add indicator */}
                      <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                        <div className="text-pos-price tabular text-text font-bold">
                          ₹{prod.unit_price.toFixed(2)}
                        </div>
                        <span className="text-xs font-semibold text-accent opacity-0 group-hover:opacity-100 transition-opacity">
                          + Add
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Active Cart & Tender Panel */}
        <div className="w-full lg:w-96 flex flex-col bg-surface rounded-2xl border border-border shadow-xs overflow-hidden shrink-0">
          <div className="p-4 border-b border-border flex items-center justify-between bg-surface-subtle">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-bold text-text">Current Cart</h2>
              <span className="text-xs text-text-muted">({cart.reduce((s, i) => s + i.quantity, 0)} items)</span>
            </div>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-danger-text hover:underline font-semibold cursor-pointer"
              >
                Clear Cart
              </button>
            )}
          </div>

          {/* Cart Item Rows */}
          <div className="flex-1 overflow-y-auto divide-y divide-border p-2">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-text-muted">
                <ShoppingCart className="w-10 h-10 text-border-strong mb-2" />
                <p className="text-xs font-semibold text-text">Cart is currently empty</p>
                <p className="text-[11px] text-text-muted mt-1">
                  Scan a barcode or click a product on the left to add items to cart.
                </p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.product.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-text truncate">{item.product.name}</div>
                    <div className="text-[11px] text-text-muted tabular">
                      ₹{item.product.unit_price.toFixed(2)} each
                    </div>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center gap-1.5 bg-surface-subtle border border-border rounded-lg p-0.5">
                    <button
                      onClick={() => updateQuantity(item.product.id, -1)}
                      className="p-1 rounded text-text-secondary hover:text-text hover:bg-surface cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular text-text">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item.product.id, 1)}
                      className="p-1 rounded text-text-secondary hover:text-text hover:bg-surface cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Line Total & Remove */}
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold tabular text-text">
                      ₹{(item.product.unit_price * item.quantity).toFixed(2)}
                    </div>
                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="text-[10px] text-danger-text hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Financial Summary & Tender Trigger */}
          <div className="p-4 border-t border-border bg-surface-subtle space-y-2">
            <div className="flex justify-between text-xs text-text-secondary">
              <span>Subtotal</span>
              <span className="tabular font-medium text-text">₹{rawSubtotal.toFixed(2)}</span>
            </div>

            {totalDiscount > 0 && (
              <div className="flex justify-between text-xs text-danger-text font-medium">
                <span>Discount Applied</span>
                <span className="tabular">-₹{totalDiscount.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between text-xs text-text-secondary">
              <span>
                {settings?.tax_label || "Tax"} ({taxRate}% {taxInclusive ? "Inc." : "Add."})
              </span>
              <span className="tabular font-medium text-text">₹{taxAmount.toFixed(2)}</span>
            </div>

            {/* §4 & §7.4 Grand Total: text-display tabular */}
            <div className="pt-2 border-t border-border flex justify-between items-baseline">
              <span className="text-overline uppercase text-text-muted">Grand Total</span>
              <span className="text-display tabular text-text tracking-tight">
                ₹{grandTotal.toFixed(2)}
              </span>
            </div>

            {/* §8 Charge Button: Full width, largest button, Indigo accent */}
            <Button
              onClick={() => {
                setCheckoutError(null);
                setIsCheckoutOpen(true);
              }}
              disabled={cart.length === 0}
              variant="primary"
              className="w-full mt-3 font-bold text-base py-3 cursor-pointer shadow-sm"
              size="lg"
            >
              Charge (F2) &bull; ₹{grandTotal.toFixed(2)}
            </Button>
          </div>
        </div>
      </div>

      {/* Tender Modal */}
      <Modal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        title="Payment & Tender"
        description="Select payment tender and confirm transaction"
        maxWidth="md"
      >
        <div className="space-y-4">
          {checkoutError && (
            <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
              <span>{checkoutError}</span>
            </div>
          )}

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-2">
              Payment Method
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("CASH")}
                className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === "CASH"
                    ? "border-accent bg-accent-subtle text-accent-text font-bold"
                    : "border-border bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                <Banknote className="w-5 h-5" />
                <span className="text-xs">Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("CARD")}
                className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === "CARD"
                    ? "border-accent bg-accent-subtle text-accent-text font-bold"
                    : "border-border bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-xs">Card</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("UPI")}
                className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === "UPI"
                    ? "border-accent bg-accent-subtle text-accent-text font-bold"
                    : "border-border bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                <QrCode className="w-5 h-5" />
                <span className="text-xs">UPI QR</span>
              </button>
            </div>
          </div>

          {/* Cash Tender Calculation (§8 Change due: large, bold, Success text) */}
          {paymentMethod === "CASH" && (
            <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-text-secondary font-semibold">Total Payable</span>
                <span className="font-bold text-sm tabular text-text">
                  ₹{grandTotal.toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-text-secondary uppercase mb-1">
                  Cash Received (₹)
                </label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 500"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full px-3 py-2 bg-surface border border-border-strong rounded-lg text-sm font-bold tabular text-text focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-border text-xs">
                <span className="font-semibold text-text-secondary">Change Due</span>
                <span className="font-extrabold text-xl tabular text-success-text">
                  ₹{changeDue.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Customer Name Field */}
          <Input
            id="customerName"
            name="customerName"
            label="Customer Name (Optional)"
            placeholder="e.g. Walk-in Customer"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />

          <div className="pt-2 flex gap-3">
            <Button
              variant="secondary"
              className="w-1/3"
              onClick={() => setIsCheckoutOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="w-2/3 font-bold"
              size="lg"
              isLoading={checkoutMutation.isPending}
              onClick={() => checkoutMutation.mutate()}
            >
              Charge Sale &bull; ₹{grandTotal.toFixed(2)}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Sale Success & Printable Invoice Modal */}
      <Modal
        isOpen={isSuccessOpen}
        onClose={() => setIsSuccessOpen(false)}
        title="Transaction Completed"
        description="Sale successfully recorded into immutable ledger"
        maxWidth="md"
      >
        {completedSale && (
          <div className="space-y-4">
            <div className="text-center py-4 bg-accent-subtle rounded-xl border border-accent/20">
              <CheckCircle2 className="w-10 h-10 text-accent mx-auto mb-2" />
              <div className="text-xs uppercase tracking-wider font-semibold text-text-secondary">
                Gapless Invoice Number
              </div>
              <div className="text-2xl font-extrabold font-mono text-accent-text mt-0.5">
                {completedSale.invoice_number}
              </div>
              <div className="text-xs tabular text-text font-semibold mt-1">
                Total Paid: ₹{completedSale.total_amount.toFixed(2)} ({completedSale.payment_method})
              </div>
            </div>

            {/* §6 Receipt (80mm thermal preview): strictly IBM Plex Mono, white #FFFFFF paper, #111111 ink */}
            <div
              id="printable-receipt"
              className="p-5 rounded-xl bg-white border border-[#E2E8F0] shadow-xs text-[#111111] font-mono text-[12px] leading-4 select-text"
            >
              <div className="text-center font-semibold text-[13px] tracking-tight">
                {activeTenant?.tenant_name || "STOCKSENSE RETAIL"}
              </div>
              <div className="text-center text-[10px] text-[#555555]">
                TAX INVOICE &bull; {completedSale.invoice_number}
              </div>
              <div className="text-center text-[10px] text-[#555555]">
                {new Date(completedSale.created_at).toLocaleString()}
              </div>
              <div className="text-center text-[10px] text-[#555555]">
                Cashier: {completedSale.cashier_name || user?.full_name || "Staff"}
              </div>
              <div className="text-[#888888] overflow-hidden whitespace-nowrap my-1 text-center select-none">
                ------------------------------------
              </div>
              <div className="space-y-1 font-normal">
                {completedSale.items?.map((item) => (
                  <div key={item.id} className="flex justify-between items-baseline text-[12px]">
                    <span className="truncate pr-2">
                      {item.quantity}x {item.product_name_snapshot}
                    </span>
                    <span className="shrink-0 font-medium">₹{item.line_total.toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="text-[#888888] overflow-hidden whitespace-nowrap my-1 text-center select-none">
                ------------------------------------
              </div>
              <div className="flex justify-between font-semibold text-[13px] pt-0.5">
                <span>TOTAL:</span>
                <span>₹{completedSale.total_amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-[#555555] pt-0.5">
                <span>Tender: {completedSale.payment_method}</span>
                <span>PAID</span>
              </div>
              <div className="text-[#888888] overflow-hidden whitespace-nowrap my-1 text-center select-none">
                ------------------------------------
              </div>
              <div className="text-[10px] text-center text-[#666666] mt-2">
                * THANK YOU FOR YOUR BUSINESS *
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-2">
              <Button
                variant="primary"
                onClick={() => window.print()}
                icon={<Printer className="w-4 h-4" />}
                className="w-full"
              >
                Print Thermal Receipt
              </Button>

              <Button
                variant="outline"
                icon={<FileDown className="w-4 h-4" />}
                className="w-full"
                onClick={handleDownloadCompletedPdf}
                disabled={isDownloadingPdf}
              >
                {isDownloadingPdf ? "Downloading PDF..." : "Download Invoice PDF"}
              </Button>

              <Button
                variant="secondary"
                onClick={() => setIsSuccessOpen(false)}
                className="w-full"
              >
                Start New Sale
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
