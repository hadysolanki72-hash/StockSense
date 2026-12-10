"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  IndianRupee,
  ShoppingCart,
  Boxes,
  Bell,
  ArrowUpRight,
  TrendingUp,
  Receipt,
  RotateCcw,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { api, DashboardSummary, RecentActivityItem } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export default function DashboardPage() {
  const { activeTenant, user } = useAuth();
  const isOwner = activeTenant?.role === "OWNER";

  const { data: summary, isLoading: summaryLoading } = useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary", activeTenant?.tenant_id],
    queryFn: () => api.dashboard.getSummary(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<RecentActivityItem[]>({
    queryKey: ["dashboard-activities", activeTenant?.tenant_id],
    queryFn: () => api.dashboard.getActivities(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Welcome Header & Quick Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-h1 text-text tracking-tight">
              {activeTenant?.tenant_name || "Business"} Overview
            </h1>
            <p className="text-caption text-text-muted mt-1">
              Logged in as <span className="font-semibold text-text">{user?.full_name}</span> &bull; Role:{" "}
              <Badge variant={isOwner ? "owner" : "cashier"}>{activeTenant?.role}</Badge>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/pos">
              <Button variant="primary" icon={<ShoppingCart className="w-4 h-4" />}>
                Launch POS Terminal
              </Button>
            </Link>
            {isOwner && (
              <Link href="/inventory">
                <Button variant="secondary" icon={<Boxes className="w-4 h-4" />}>
                  Manage Catalog
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Live KPI Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Today's Net Revenue"
            value={summary ? `₹${(summary.today_revenue ?? (summary as any).today_sales_revenue ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "₹0.00"}
            subValue={summary ? `${summary.today_transactions_count ?? (summary as any).today_sales_count ?? 0} completed sales today` : "0 sales"}
            icon={<IndianRupee className="w-4 h-4" />}
          />

          <StatCard
            title="Month to Date"
            value={summary ? `₹${(summary.current_month_revenue ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "₹0.00"}
            changePct={summary?.mom_revenue_growth_pct ?? (summary as any)?.month_over_month_change_pct}
            isNew={Boolean(summary?.is_new_revenue_baseline ?? (summary as any)?.month_is_new)}
            changeLabel="vs previous month"
            icon={<TrendingUp className="w-4 h-4" />}
          />

          <StatCard
            title="Catalog Valuation (Retail)"
            value={summary ? `₹${(summary.inventory_valuation_retail ?? (summary as any).total_inventory_valuation_at_retail ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "₹0.00"}
            subValue={
              isOwner && ((summary?.inventory_valuation_cost !== null && summary?.inventory_valuation_cost !== undefined) || ((summary as any)?.total_inventory_valuation_at_cost !== null && (summary as any)?.total_inventory_valuation_at_cost !== undefined))
                ? `Cost: ₹${((summary?.inventory_valuation_cost ?? (summary as any)?.total_inventory_valuation_at_cost) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                : `${summary?.total_products_count || 0} active SKUs`
            }
            icon={<Boxes className="w-4 h-4" />}
          />

          <StatCard
            title="Stock Alerts"
            value={(summary?.active_low_stock_alerts_count ?? (summary as any)?.active_stock_alerts_count) || 0}
            subValue={
              (summary?.active_low_stock_alerts_count ?? (summary as any)?.active_stock_alerts_count)
                ? "Immediate reorder required"
                : "All items above reorder point"
            }
            variant={(summary?.active_low_stock_alerts_count ?? (summary as any)?.active_stock_alerts_count) ? "alert" : "default"}
            icon={<AlertTriangle className="w-4 h-4" />}
          />
        </div>

        {/* Main Grid: Activity Feed & Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Activity Stream */}
          <div className="lg:col-span-2 bg-surface rounded-2xl border border-border p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-base font-bold text-text">Recent Live Activity</h3>
                <p className="text-xs text-text-muted">Audit log &amp; transaction events</p>
              </div>
              <Link href="/sales" className="text-xs font-semibold text-accent hover:underline flex items-center gap-1">
                View all sales <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="mt-4 divide-y divide-border">
              {activitiesLoading ? (
                <div className="py-8 text-center text-xs text-text-muted">Loading activity stream...</div>
              ) : !activities || activities.length === 0 ? (
                <div className="py-8 text-center text-xs text-text-muted">
                  No recent activities recorded yet. Complete a sale in the POS to begin!
                </div>
              ) : (
                activities.slice(0, 6).map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-surface-subtle text-accent border border-border">
                        {item.type === "SALE" ? (
                          <Receipt className="w-4 h-4 text-success-text" />
                        ) : item.type === "REFUND" ? (
                          <RotateCcw className="w-4 h-4 text-danger-text" />
                        ) : item.type === "ALERT" ? (
                          <Bell className="w-4 h-4 text-warning-text" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-accent" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-text">{item.title}</div>
                        <div className="text-xs text-text-muted">
                          {item.description} {item.actor_name && `• by ${item.actor_name}`}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {typeof item.amount === "number" && (
                        <div className="text-sm font-bold tabular text-text">
                          ₹{item.amount.toFixed(2)}
                        </div>
                      )}
                      <div className="text-[11px] text-text-muted">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Shortcuts & Quick Actions Side Panel */}
          <div className="space-y-4">
            <div className="bg-surface rounded-2xl border border-border p-6 shadow-xs">
              <h3 className="text-base font-bold text-text mb-1">Quick Shortcuts</h3>
              <p className="text-xs text-text-muted mb-4">Frequently used operations</p>

              <div className="space-y-2">
                <Link
                  href="/pos"
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-accent-subtle hover:border-accent/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-success-bg text-success-text">
                      <ShoppingCart className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-text">Open POS Register</div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                </Link>

                <Link
                  href="/inventory"
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-accent-subtle hover:border-accent/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-info-bg text-info-text">
                      <Boxes className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-text">Adjust Product Stock</div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                </Link>

                <Link
                  href="/alerts"
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-accent-subtle hover:border-accent/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-warning-bg text-warning-text">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-text">Review Stock Alerts</div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                </Link>

                {isOwner && (
                  <Link
                    href="/reports"
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:bg-accent-subtle hover:border-accent/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-accent-subtle text-accent-text">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <div className="text-xs font-semibold text-text">Generate Reports &amp; PDF</div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-text-muted" />
                  </Link>
                )}
              </div>
            </div>

            {/* Enterprise Security Reference Box */}
            <div className="p-4 rounded-2xl bg-surface-subtle border border-border text-xs text-text">
              <div className="font-bold flex items-center gap-1.5 text-accent-text">
                <Sparkles className="w-4 h-4" /> Cryptographic Tenant Security
              </div>
              <p className="mt-1 leading-relaxed text-[11px] text-text-secondary">
                Data is isolated to tenant ID <code className="font-mono bg-surface px-1 py-0.5 rounded border border-border">{activeTenant?.tenant_id}</code> via PostgreSQL Row-Level Security.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
