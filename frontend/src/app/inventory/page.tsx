"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  History,
  TrendingDown,
  TrendingUp,
  AlertCircle,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { api, Product, Category, Supplier } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const { activeTenant } = useAuth();
  const isOwner = activeTenant?.role === "OWNER";

  // Filter States
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedStockStatus, setSelectedStockStatus] = useState<string>("");

  // Modals & Drawers
  const [isAddEditOpen, setIsAddEditOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State for Add / Edit
  const [formData, setFormData] = useState({
    sku: "",
    barcode: "",
    name: "",
    description: "",
    category_id: "",
    supplier_id: "",
    unit_price: 0,
    cost_price: 0,
    stock_quantity: 0,
    reorder_threshold: 10,
  });

  // Queries
  const { data: productsData, isLoading } = useQuery({
    queryKey: [
      "inventory-products",
      activeTenant?.tenant_id,
      search,
      selectedCategory,
      selectedStockStatus,
    ],
    queryFn: () =>
      api.products.list({
        size: 50,
        q: search || undefined,
        category_id: selectedCategory || undefined,
        stock_status: selectedStockStatus || undefined,
      }),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: categories } = useQuery<Category[]>({
    queryKey: ["categories", activeTenant?.tenant_id],
    queryFn: () => api.categories.list(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: suppliers } = useQuery<Supplier[]>({
    queryKey: ["suppliers", activeTenant?.tenant_id],
    queryFn: () => api.suppliers.list(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // Save Product Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingProduct) {
        return api.products.update(editingProduct.id, formData);
      } else {
        return api.products.create(formData);
      }
    },
    onSuccess: () => {
      setIsAddEditOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["inventory-products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["stock-alerts"] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || "Failed to save product.");
    },
  });

  // Adjust Stock Mutation
  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!adjustingProduct) return;
      return api.products.adjustStock(
        adjustingProduct.id,
        adjustDelta,
        adjustReason
      );
    },
    onSuccess: () => {
      setIsAdjustOpen(false);
      setAdjustingProduct(null);
      setAdjustDelta(0);
      setAdjustReason("");
      queryClient.invalidateQueries({ queryKey: ["inventory-products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["stock-alerts"] });
    },
    onError: (err: any) => {
      setErrorMsg(err?.message || "Failed to adjust stock.");
    },
  });

  // Delete / Archive Mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.products.deleteOrArchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-products"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["stock-alerts"] });
    },
    onError: (err: any) => {
      alert(err?.message || "Failed to delete product.");
    },
  });

  const resetForm = () => {
    setFormData({
      sku: "",
      barcode: "",
      name: "",
      description: "",
      category_id: "",
      supplier_id: "",
      unit_price: 0,
      cost_price: 0,
      stock_quantity: 0,
      reorder_threshold: 10,
    });
    setEditingProduct(null);
    setErrorMsg(null);
  };

  const openAddModal = () => {
    resetForm();
    setIsAddEditOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      sku: product.sku,
      barcode: product.barcode || "",
      name: product.name,
      description: product.description || "",
      category_id: product.category_id || "",
      supplier_id: product.supplier_id || "",
      unit_price: product.unit_price,
      cost_price: product.cost_price || 0,
      stock_quantity: product.stock_quantity,
      reorder_threshold: product.reorder_threshold,
    });
    setErrorMsg(null);
    setIsAddEditOpen(true);
  };

  const openAdjustModal = (product: Product) => {
    setAdjustingProduct(product);
    setAdjustDelta(0);
    setAdjustReason("");
    setErrorMsg(null);
    setIsAdjustOpen(true);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Inventory &amp; Catalog Management
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Live multi-tenant stock ledger &bull; Reorder point tracking &bull; SKU barcode lookup
            </p>
          </div>

          {isOwner && (
            <Button
              variant="primary"
              onClick={openAddModal}
              icon={<Plus className="w-4 h-4" />}
            >
              Add New Product
            </Button>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col md:flex-row items-center gap-3 bg-surface p-4 rounded-2xl border border-border shadow-xs">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search by product name, SKU, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-surface-subtle border border-border rounded-xl text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 bg-surface-subtle border border-border rounded-xl text-xs text-text focus:outline-none focus:ring-2 focus:ring-accent w-full md:w-auto"
            >
              <option value="">All Categories</option>
              {categories?.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStockStatus}
              onChange={(e) => setSelectedStockStatus(e.target.value)}
              className="px-3 py-2 bg-surface-subtle border border-border rounded-xl text-xs text-text focus:outline-none focus:ring-2 focus:ring-accent w-full md:w-auto"
            >
              <option value="">All Stock Levels</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock (Alert)</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </div>

        {/* Inventory Table */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-table">
              <thead className="bg-surface-subtle border-b border-border text-text-muted text-overline font-semibold tracking-wider">
                <tr>
                  <th className="py-3 px-4">SKU / Barcode</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Retail Price</th>
                  {isOwner && <th className="py-3 px-4 text-right">Cost Price</th>}
                  <th className="py-3 px-4 text-center">Stock Level</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-text-muted">
                      Loading catalog...
                    </td>
                  </tr>
                ) : !productsData?.items?.length ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-text-muted">
                      No products match your current filters.
                    </td>
                  </tr>
                ) : (
                  productsData.items.map((prod) => (
                    <tr
                      key={prod.id}
                      className={`hover:bg-surface-subtle transition-colors ${
                        !prod.is_active ? "opacity-60 bg-surface-subtle/50" : ""
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-medium text-text">
                        <div>{prod.sku}</div>
                        {prod.barcode && (
                          <div className="text-[10px] text-text-muted font-mono">{prod.barcode}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-text">
                        {prod.name}
                        {!prod.is_active && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-surface-subtle text-text-muted border border-border font-bold">
                            ARCHIVED
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-text-secondary">
                        {prod.category_name || "General"}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold tabular text-text">
                        ₹{prod.unit_price.toFixed(2)}
                      </td>

                      {/* Cashier Cost Masking (Decision D4) */}
                      {isOwner && (
                        <td className="py-3.5 px-4 text-right tabular text-text-secondary">
                          {prod.cost_price !== null && prod.cost_price !== undefined
                            ? `₹${prod.cost_price.toFixed(2)}`
                            : "—"}
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-center font-bold tabular text-text">
                        {prod.stock_quantity}
                        <span className="text-[10px] text-text-muted ml-1">
                          (min {prod.reorder_threshold})
                        </span>
                      </td>

                      {/* §6 Inventory stock pill mapping with exact designer labels */}
                      <td className="py-3.5 px-4 text-center">
                        <Badge variant={prod.stock_status}>
                          {prod.stock_status === "in_stock"
                            ? "● In Stock"
                            : prod.stock_status === "low_stock"
                            ? "▲ Low Stock"
                            : "✕ Out of Stock"}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-1 shrink-0">
                        <button
                          onClick={() => openAdjustModal(prod)}
                          title="Adjust Stock"
                          className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle hover:text-accent-text text-text-secondary transition-colors cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                        </button>

                        {isOwner && (
                          <>
                            <button
                              onClick={() => openEditModal(prod)}
                              title="Edit Product"
                              className="p-1.5 rounded-lg border border-border hover:bg-surface-subtle hover:text-accent-text text-text-secondary transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (
                                  confirm(
                                    `Are you sure you want to delete or archive '${prod.name}'?`
                                  )
                                ) {
                                  deleteMutation.mutate(prod.id);
                                }
                              }}
                              title="Delete or Archive Product"
                              className="p-1.5 rounded-lg border border-border hover:bg-danger-bg hover:text-danger-text text-text-secondary transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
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

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={isAddEditOpen}
        onClose={() => setIsAddEditOpen(false)}
        title={editingProduct ? `Edit ${editingProduct.name}` : "Create New Inventory SKU"}
        description="Catalog items are strictly isolated per tenant boundary"
        maxWidth="lg"
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="sku"
              name="sku"
              label="SKU Code"
              placeholder="e.g. BEV-COLA-500"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
              required
            />
            <Input
              id="barcode"
              name="barcode"
              label="Barcode (EAN-13 / UPC)"
              placeholder="e.g. 8901234567890"
              value={formData.barcode}
              onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
            />
          </div>

          <Input
            id="name"
            name="name"
            label="Product Title"
            placeholder="e.g. Coca-Cola 500ml Can"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Category
              </label>
              <select
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className="w-full px-3.5 py-2 bg-surface border border-border-strong rounded-lg text-sm text-text focus:ring-2 focus:ring-accent"
              >
                <option value="">Select Category</option>
                {categories?.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
                Primary Supplier
              </label>
              <select
                value={formData.supplier_id}
                onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                className="w-full px-3.5 py-2 bg-surface border border-border-strong rounded-lg text-sm text-text focus:ring-2 focus:ring-accent"
              >
                <option value="">Select Supplier</option>
                {suppliers?.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              id="unit_price"
              name="unit_price"
              label="Retail Unit Price (₹)"
              type="number"
              step="0.01"
              value={formData.unit_price}
              onChange={(e) =>
                setFormData({ ...formData, unit_price: parseFloat(e.target.value) || 0 })
              }
              required
            />

            <Input
              id="cost_price"
              name="cost_price"
              label="Cost Price (₹) [Owner Only]"
              type="number"
              step="0.01"
              value={formData.cost_price}
              onChange={(e) =>
                setFormData({ ...formData, cost_price: parseFloat(e.target.value) || 0 })
              }
            />

            <Input
              id="reorder_threshold"
              name="reorder_threshold"
              label="Reorder Threshold"
              type="number"
              value={formData.reorder_threshold}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  reorder_threshold: parseInt(e.target.value) || 0,
                })
              }
            />
          </div>

          {!editingProduct && (
            <Input
              id="stock_quantity"
              name="stock_quantity"
              label="Initial Opening Stock"
              type="number"
              value={formData.stock_quantity}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  stock_quantity: parseInt(e.target.value) || 0,
                })
              }
            />
          )}

          <div className="pt-2 flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => setIsAddEditOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {editingProduct ? "Update Product" : "Save Product"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={isAdjustOpen}
        onClose={() => setIsAdjustOpen(false)}
        title={`Adjust Stock: ${adjustingProduct?.name}`}
        description={`Current quantity: ${adjustingProduct?.stock_quantity} units`}
        maxWidth="md"
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text">
              {errorMsg}
            </div>
          )}

          <div className="p-3 rounded-xl bg-surface-subtle border border-border text-xs">
            <div className="font-semibold text-text">Stock Ledger Integrity Rule:</div>
            <div className="text-text-muted mt-0.5">
              Every stock delta generates an immutable stock movement record linked to user ID.
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
              Adjustment Quantity Delta
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                placeholder="e.g. +10 (restock) or -2 (damage/spoilage)"
                value={adjustDelta || ""}
                onChange={(e) => setAdjustDelta(parseInt(e.target.value) || 0)}
                className="w-full px-3.5 py-2 bg-surface border border-border-strong rounded-lg text-sm tabular text-text font-bold focus:ring-2 focus:ring-accent"
              />
            </div>
            <p className="text-[11px] text-text-muted mt-1">
              Resulting Stock:{" "}
              <strong className="text-text">
                {(adjustingProduct?.stock_quantity || 0) + adjustDelta}
              </strong>
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text uppercase tracking-wider mb-1.5">
              Reason / Reference
            </label>
            <input
              type="text"
              placeholder="e.g. Supplier PO #4092 received, or damaged goods write-off"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              className="w-full px-3.5 py-2 bg-surface border border-border-strong rounded-lg text-sm text-text placeholder:text-text-muted focus:ring-2 focus:ring-accent"
              required
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={() => setIsAdjustOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={adjustDelta === 0 || !adjustReason.trim()}
              isLoading={adjustMutation.isPending}
              onClick={() => adjustMutation.mutate()}
            >
              Confirm Adjustment
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
