"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldAlert,
  ShieldCheck,
  Server,
  Building2,
  Users,
  Boxes,
  Receipt,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Lock,
  PauseCircle,
  PlayCircle,
  TrendingUp,
  CreditCard,
  Eye,
  MapPin,
  Phone,
  FileText,
  BadgePercent,
  Calendar,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/lib/auth-context";
import { api, AdminTenantItem, AdminTenantDetail, PlatformHealth } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { Modal } from "@/components/ui/Modal";

export default function AdminPage() {
  const { user, isPlatformAdmin, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [selectedTenant, setSelectedTenant] = useState<AdminTenantItem | null>(null);
  const [targetStatus, setTargetStatus] = useState<"active" | "suspended">("suspended");
  const [suspensionReason, setSuspensionReason] = useState("");
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Business Detail / Inspection Modal state
  const [inspectTenantId, setInspectTenantId] = useState<string | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const {
    data: health,
    isLoading: healthLoading,
    refetch: refetchHealth,
  } = useQuery<PlatformHealth>({
    queryKey: ["platform-health"],
    queryFn: () => api.admin.getHealth(),
    enabled: isPlatformAdmin,
  });

  const {
    data: tenants = [],
    isLoading: tenantsLoading,
    refetch: refetchTenants,
  } = useQuery<AdminTenantItem[]>({
    queryKey: ["admin-tenants"],
    queryFn: () => api.admin.listTenants(),
    enabled: isPlatformAdmin,
  });

  const {
    data: tenantDetail,
    isLoading: detailLoading,
  } = useQuery<AdminTenantDetail>({
    queryKey: ["admin-tenant-detail", inspectTenantId],
    queryFn: () => (inspectTenantId ? api.admin.getDetails(inspectTenantId) : Promise.reject()),
    enabled: Boolean(inspectTenantId && detailModalOpen),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      tenantId,
      status,
      reason,
    }: {
      tenantId: string;
      status: "active" | "suspended";
      reason?: string;
    }) => {
      return api.admin.updateStatus(tenantId, status, reason);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tenants"] });
      queryClient.invalidateQueries({ queryKey: ["platform-health"] });
      setStatusModalOpen(false);
      setSelectedTenant(null);
      setSuspensionReason("");
      setErrorMsg("");
    },
    onError: (err: any) => {
      setErrorMsg(err.message || "Failed to update tenant status");
    },
  });

  const handleOpenStatusModal = (tenant: AdminTenantItem, status: "active" | "suspended") => {
    setSelectedTenant(tenant);
    setTargetStatus(status);
    setSuspensionReason("");
    setErrorMsg("");
    setStatusModalOpen(true);
  };

  const handleOpenInspectModal = (tenantId: string) => {
    setInspectTenantId(tenantId);
    setDetailModalOpen(true);
  };

  const handleSubmitStatusChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;
    if (targetStatus === "suspended" && !suspensionReason.trim()) {
      setErrorMsg("Please provide a reason for suspension.");
      return;
    }
    updateStatusMutation.mutate({
      tenantId: selectedTenant.id,
      status: targetStatus,
      reason: suspensionReason,
    });
  };

  if (authLoading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center min-h-[400px]">
          <RefreshCw className="w-8 h-8 text-admin animate-spin" />
        </div>
      </AppShell>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto my-12 bg-surface rounded-2xl border border-danger-border p-8 text-center shadow-sm">
          <div className="w-14 h-14 rounded-full bg-danger-bg text-danger mx-auto flex items-center justify-center mb-4">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-text mb-2">Access Restricted</h2>
          <p className="text-sm text-text-secondary mb-6 leading-relaxed">
            The Platform Admin Console is strictly reserved for authorized platform administrators.
            Your current account (<span className="font-semibold text-text">{user?.email}</span>)
            does not hold platform admin privileges.
          </p>
          <div className="p-4 rounded-xl bg-surface-subtle border border-border text-xs text-text-muted text-left mb-6">
            <div className="font-semibold text-text mb-1">Academic Testing Tip:</div>
            Sign out and sign in using the 1-click <strong>Platform Admin</strong> preset on the login page
            (<code className="bg-surface px-1 py-0.5 rounded text-text font-mono">admin@stocksense.local</code>).
          </div>
          <Button variant="outline" onClick={() => (window.location.href = "/login")}>
            Switch Account
          </Button>
        </div>
      </AppShell>
    );
  }

  // Format currency helper
  const formatCurrency = (amount: number, cur: string = "INR") => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Page Header with Teal Admin Accent */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-admin-subtle text-admin-text border border-admin/20">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-text">
                StockSense Platform Administration
              </h1>
            </div>
            <p className="text-sm text-text-muted mt-1">
              Multi-tenant platform oversight, live sales performance across all businesses, and service health monitoring.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${healthLoading || tenantsLoading ? "animate-spin" : ""}`} />}
              onClick={() => {
                refetchHealth();
                refetchTenants();
              }}
            >
              Refresh Metrics
            </Button>
          </div>
        </div>

        {/* Global Platform KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Platform GMV"
            value={formatCurrency(health?.total_platform_revenue || 0)}
            icon={<TrendingUp className="w-5 h-5 text-admin-text" />}
            subValue="Gross sales across all tenants"
          />
          <StatCard
            title="Active Businesses"
            value={health?.total_tenants || 0}
            icon={<Building2 className="w-5 h-5 text-admin-text" />}
            subValue={`${health?.active_tenants || 0} active • 100% operational`}
          />
          <StatCard
            title="Total Orders Processed"
            value={(health?.total_platform_transactions || 0).toLocaleString()}
            icon={<Receipt className="w-5 h-5 text-admin-text" />}
            subValue="Combined POS checkouts"
          />
          <StatCard
            title="Catalog Size"
            value={(health?.total_platform_products || 0).toLocaleString()}
            icon={<Boxes className="w-5 h-5 text-admin-text" />}
            subValue="Total SKUs catalogued"
          />
        </div>

        {/* Multi-Tenant Privacy Guarantee Banner */}
        <div className="rounded-xl bg-admin-subtle border border-admin/20 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-admin-text shrink-0 mt-0.5" />
          <div className="text-xs text-text leading-relaxed">
            <span className="font-semibold text-admin-text">Multi-Tenant Architecture &amp; RLS Enforcement:</span>{" "}
            All tenant transactions, products, and movements are isolated at the database level via PostgreSQL Row-Level Security (RLS). Platform administrators can view high-level financial volume, transaction health, and manage tenant availability without interfering with tenant tenant-scoped sessions.
          </div>
        </div>

        {/* Tenants Overview Table */}
        <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-2xs">
          <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-subtle">
            <div>
              <h2 className="font-semibold text-sm text-text">Registered Commercial Businesses</h2>
              <p className="text-xs text-text-muted">
                Real-world businesses active on the system with live revenue, order counts, and catalog metrics.
              </p>
            </div>
            <div className="text-xs text-text-secondary">
              Total Active Tenants: <span className="font-semibold text-text">{tenants.length}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-table">
              <thead className="bg-surface-subtle text-text-muted border-b border-border text-overline font-semibold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Business Tenant</th>
                  <th className="py-3 px-4">Plan Tier</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Products</th>
                  <th className="py-3 px-4 text-right">Orders</th>
                  <th className="py-3 px-4 text-right">Total Revenue</th>
                  <th className="py-3 px-4 text-right">Avg Order Value</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenantsLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-text-muted">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto text-admin mb-2" />
                      Loading business registries and sales metrics...
                    </td>
                  </tr>
                ) : tenants.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-text-muted">
                      No businesses registered on this platform instance.
                    </td>
                  </tr>
                ) : (
                  tenants.map((t) => {
                    const isActive = t.status === "active";
                    const revenue = t.total_revenue || 0;
                    const aov = t.average_order_value || 0;
                    return (
                      <tr key={t.id} className="hover:bg-surface-subtle transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-text flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-admin-text" />
                            {t.business_name}
                          </div>
                          <div className="text-[10px] text-text-muted font-mono mt-0.5">
                            ID: {t.id} &bull; {t.users_count || 1} team members
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-admin-subtle text-admin-text uppercase border border-admin/20">
                            {t.plan_tier}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={isActive ? "active" : "suspended"} size="sm">
                            {isActive ? "Active" : "Suspended"}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-text tabular">
                          <span className="inline-flex items-center gap-1">
                            <Boxes className="w-3 h-3 text-text-muted" />
                            {t.products_count}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-text tabular">
                          <span className="inline-flex items-center gap-1">
                            <Receipt className="w-3 h-3 text-text-muted" />
                            {t.sales_count}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-success-text tabular">
                          {formatCurrency(revenue, t.currency || "INR")}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-text-secondary tabular">
                          {formatCurrency(aov, t.currency || "INR")}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-admin-text hover:bg-admin-subtle hover:border-admin/40 text-xs py-1 h-7"
                              icon={<Eye className="w-3.5 h-3.5" />}
                              onClick={() => handleOpenInspectModal(t.id)}
                            >
                              Inspect Sales
                            </Button>

                            {isActive ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-danger-text hover:bg-danger-bg hover:border-danger-border text-xs py-1 h-7"
                                icon={<PauseCircle className="w-3.5 h-3.5" />}
                                onClick={() => handleOpenStatusModal(t, "suspended")}
                              >
                                Suspend
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-success-text hover:bg-success-bg hover:border-success-border text-xs py-1 h-7"
                                icon={<PlayCircle className="w-3.5 h-3.5" />}
                                onClick={() => handleOpenStatusModal(t, "active")}
                              >
                                Reactivate
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Business Details & Sales Drilldown Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={tenantDetail ? `${tenantDetail.business_name} - Sales & Performance Drilldown` : "Business Details"}
      >
        {detailLoading ? (
          <div className="py-12 text-center text-text-muted">
            <RefreshCw className="w-7 h-7 animate-spin mx-auto text-admin mb-2" />
            Loading business financial audit and transactions...
          </div>
        ) : tenantDetail ? (
          <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
            {/* Financial Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                <div className="text-[10px] uppercase font-semibold text-text-muted">Gross Sales</div>
                <div className="text-lg font-bold text-success-text font-mono mt-0.5 tabular">
                  {formatCurrency(tenantDetail.total_revenue, tenantDetail.currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                <div className="text-[10px] uppercase font-semibold text-text-muted">Net Revenue</div>
                <div className="text-lg font-bold text-text font-mono mt-0.5 tabular">
                  {formatCurrency(tenantDetail.net_revenue, tenantDetail.currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                <div className="text-[10px] uppercase font-semibold text-text-muted">Avg Order Value</div>
                <div className="text-lg font-bold text-text font-mono mt-0.5 tabular">
                  {formatCurrency(tenantDetail.average_order_value, tenantDetail.currency)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                <div className="text-[10px] uppercase font-semibold text-text-muted">Refunds Processed</div>
                <div className="text-lg font-bold text-danger-text font-mono mt-0.5 tabular">
                  {formatCurrency(tenantDetail.total_refunds, tenantDetail.currency)}
                </div>
              </div>
            </div>

            {/* Store Operational Info */}
            <div className="p-3 rounded-xl bg-surface-subtle border border-border text-xs space-y-1.5">
              <div className="font-semibold text-text mb-1">Store Operational Profile</div>
              {tenantDetail.address && (
                <div className="flex items-center gap-2 text-text-secondary">
                  <MapPin className="w-3.5 h-3.5 text-admin-text shrink-0" />
                  <span>{tenantDetail.address}</span>
                </div>
              )}
              {tenantDetail.phone && (
                <div className="flex items-center gap-2 text-text-secondary">
                  <Phone className="w-3.5 h-3.5 text-admin-text shrink-0" />
                  <span>{tenantDetail.phone}</span>
                </div>
              )}
              <div className="flex items-center gap-4 text-text-secondary pt-1">
                <span className="flex items-center gap-1">
                  <BadgePercent className="w-3.5 h-3.5 text-admin-text" />
                  Tax: <strong>{tenantDetail.tax_rate}% {tenantDetail.tax_label}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-admin-text" />
                  Invoice Prefix: <strong>{tenantDetail.invoice_prefix}</strong>
                </span>
                {tenantDetail.gstin_or_tax_id && (
                  <span>GSTIN: <strong>{tenantDetail.gstin_or_tax_id}</strong></span>
                )}
              </div>
            </div>

            {/* Team Members */}
            <div>
              <div className="text-xs font-semibold text-text mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-admin-text" />
                Authorized Team Members ({tenantDetail.members.length})
              </div>
              <div className="rounded-lg border border-border overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-surface-subtle text-text-muted border-b border-border text-[10px] uppercase font-semibold">
                    <tr>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tenantDetail.members.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-3 font-medium text-text">{m.full_name}</td>
                        <td className="py-2 px-3 text-text-muted">{m.email}</td>
                        <td className="py-2 px-3">
                          <Badge variant={m.role === "OWNER" ? "owner" : "cashier"} size="sm">
                            {m.role}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top Revenue Products */}
            {tenantDetail.top_products.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-text mb-2 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-admin-text" />
                  Top Revenue Drivers
                </div>
                <div className="rounded-lg border border-border overflow-hidden text-xs">
                  <table className="w-full text-left">
                    <thead className="bg-surface-subtle text-text-muted border-b border-border text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="py-2 px-3">Product Name</th>
                        <th className="py-2 px-3">SKU</th>
                        <th className="py-2 px-3 text-right">Units Sold</th>
                        <th className="py-2 px-3 text-right">Total Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {tenantDetail.top_products.map((p, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-text">{p.name}</td>
                          <td className="py-2 px-3 text-text-muted font-mono text-[11px]">{p.sku}</td>
                          <td className="py-2 px-3 text-right font-mono font-medium tabular">{p.units_sold}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-success-text tabular">
                            {formatCurrency(p.revenue, tenantDetail.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Recent Completed Transactions */}
            <div>
              <div className="text-xs font-semibold text-text mb-2 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-admin-text" />
                Recent Sales Transactions
              </div>
              <div className="rounded-lg border border-border overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-surface-subtle text-text-muted border-b border-border text-[10px] uppercase font-semibold">
                    <tr>
                      <th className="py-2 px-3">Invoice #</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Payment</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tenantDetail.recent_sales.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-mono font-bold text-accent-text">{s.invoice_number}</td>
                        <td className="py-2 px-3 text-text-muted">
                          {new Date(s.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2 px-3 text-text">{s.customer_name || "Walk-in Customer"}</td>
                        <td className="py-2 px-3">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-surface-subtle text-text border border-border">
                            {s.payment_method}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-success-text tabular">
                          {formatCurrency(s.total_amount, tenantDetail.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-2 text-right">
              <Button size="sm" variant="outline" onClick={() => setDetailModalOpen(false)}>
                Close Drilldown
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Tenant Status Confirmation Modal */}
      <Modal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={targetStatus === "suspended" ? "Suspend Business Tenant" : "Reactivate Business Tenant"}
      >
        <form onSubmit={handleSubmitStatusChange} className="space-y-4">
          <div className="p-3 rounded-lg bg-surface-subtle border border-border text-xs">
            <div className="font-semibold text-text">{selectedTenant?.business_name}</div>
            <div className="text-[11px] text-text-muted font-mono mt-0.5">ID: {selectedTenant?.id}</div>
          </div>

          {targetStatus === "suspended" ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
                <span>
                  Suspending this tenant will immediately block all owner and cashier operations (POS sales, inventory edits, reports) until reinstated.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Reason for Suspension <span className="text-danger">*</span>
                </label>
                <textarea
                  className="w-full rounded-lg border border-border-strong p-2 text-xs text-text bg-surface focus:outline-none focus:ring-1 focus:ring-danger"
                  rows={3}
                  placeholder="e.g. Terms violation, payment default, administrative hold..."
                  value={suspensionReason}
                  onChange={(e) => setSuspensionReason(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-success-bg border border-success-border text-xs text-success-text leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
              <span>
                Reactivating this tenant will restore full access for all registered owners and cashiers.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-danger-bg border border-danger-border text-xs text-danger-text">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setStatusModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={targetStatus === "suspended" ? "danger-high" : "admin"}
              size="sm"
              isLoading={updateStatusMutation.isPending}
            >
              {targetStatus === "suspended" ? "Confirm Suspension" : "Reactivate Tenant"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
