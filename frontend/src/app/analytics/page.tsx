"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  TrendingUp,
  AlertOctagon,
  Boxes,
  PieChart,
  Calendar,
  Layers,
  ArrowUpRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  api,
  SalesTrendPoint,
  DeadStockItem,
  TopProductItem,
  CategoryPerformanceItem,
} from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import { BusinessAnalysisGraph, Granularity } from "@/components/analytics/BusinessAnalysisGraph";

export default function AnalyticsPage() {
  const { activeTenant } = useAuth();
  const [granularity, setGranularity] = useState<Granularity>("day");
  const [deadStockDays, setDeadStockDays] = useState<number>(90);

  // Queries
  const { data: trends, isLoading: trendsLoading } = useQuery<SalesTrendPoint[]>({
    queryKey: ["analytics-trends", activeTenant?.tenant_id, granularity],
    queryFn: () => api.analytics.getTrends(granularity),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: rawDeadStock, isLoading: deadStockLoading } = useQuery<DeadStockItem[]>({
    queryKey: ["analytics-deadstock", activeTenant?.tenant_id, deadStockDays],
    queryFn: () => api.analytics.getDeadStock(deadStockDays),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // §6 Dead Stock: Tri-State sorted by severity (worst first)
  const deadStock = rawDeadStock
    ? [...rawDeadStock].sort((a, b) => {
        const severityMap: Record<string, number> = {
          NEVER_SOLD: 1,
          NO_RECENT_SALES: 2,
          INSUFFICIENT_HISTORY: 3,
        };
        const orderA = severityMap[a.classification] || 4;
        const orderB = severityMap[b.classification] || 4;
        if (orderA !== orderB) return orderA - orderB;
        return b.capital_locked - a.capital_locked;
      })
    : [];

  const { data: topProducts, isLoading: topLoading } = useQuery<TopProductItem[]>({
    queryKey: ["analytics-top", activeTenant?.tenant_id],
    queryFn: () => api.analytics.getTopProducts(10),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const { data: categories, isLoading: catLoading } = useQuery<CategoryPerformanceItem[]>({
    queryKey: ["analytics-categories", activeTenant?.tenant_id],
    queryFn: () => api.analytics.getCategoryPerformance(),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  const totalCapitalLocked = deadStock?.reduce((sum, item) => sum + item.capital_locked, 0) || 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Business Intelligence &amp; Analytics
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Timezone-aware continuous revenue trend models &bull; Tri-state dead stock engine &bull; Margin analytics
            </p>
          </div>

        </div>

        {/* Interactive Business Analysis Graph (Day, Week, Month) */}
        <BusinessAnalysisGraph
          data={trends}
          isLoading={trendsLoading}
          granularity={granularity}
          onGranularityChange={setGranularity}
        />

        {/* Tri-State Dead Stock Classification Engine */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-border gap-3">
            <div>
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-5 h-5 text-warning" />
                <h2 className="text-base font-bold text-text">
                  Tri-State Dead Stock Engine
                </h2>
              </div>
              <p className="text-xs text-text-muted mt-1">
                Classifies stagnant inventory without unfairly flagging freshly created items (Ordered worst-first).
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-text">
                Locked Capital:{" "}
                <strong className="text-accent tabular">
                  ₹{totalCapitalLocked.toFixed(2)}
                </strong>
              </span>
              <select
                value={deadStockDays}
                onChange={(e) => setDeadStockDays(parseInt(e.target.value) || 90)}
                className="px-2.5 py-1.5 bg-surface-subtle border border-border rounded-lg text-xs font-medium text-text focus:ring-2 focus:ring-accent"
              >
                <option value={30}>30 Days Inactive</option>
                <option value={60}>60 Days Inactive</option>
                <option value={90}>90 Days Inactive</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border text-text-muted font-semibold uppercase">
                <tr>
                  <th className="py-2.5 px-3">Product / SKU</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-center">Classification</th>
                  <th className="py-2.5 px-3 text-center">Units on Hand</th>
                  <th className="py-2.5 px-3 text-right">Locked Capital</th>
                  <th className="py-2.5 px-3 text-right">Days Inactive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {deadStockLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-text-muted">
                      Evaluating dead stock...
                    </td>
                  </tr>
                ) : !deadStock || deadStock.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-text-muted">
                      No dead stock detected. All inventory items are rotating actively!
                    </td>
                  </tr>
                ) : (
                  deadStock.map((item) => (
                    <tr key={item.product_id} className="hover:bg-surface-subtle/50">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-text">{item.name}</div>
                        <div className="text-[10px] font-mono text-text-muted">{item.sku}</div>
                      </td>

                      <td className="py-3 px-3 text-text-secondary">{item.category_name}</td>

                      {/* §6 Tri-State Badges */}
                      <td className="py-3 px-3 text-center">
                        {item.classification === "NEVER_SOLD" ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-bold bg-danger-bg text-danger-text border border-danger-border">
                            ✕ NEVER SOLD
                          </span>
                        ) : item.classification === "NO_RECENT_SALES" ? (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-bold bg-warning-bg text-warning-text border border-warning-border">
                            ▲ NO RECENT SALES
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-medium bg-surface-subtle text-text-muted border border-border">
                            ● INSUFFICIENT HISTORY
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center font-bold tabular text-text">
                        {item.stock_quantity}
                      </td>

                      <td className="py-3 px-3 text-right font-bold tabular text-text">
                        ₹{item.capital_locked.toFixed(2)}
                        <span className="text-[10px] text-text-muted ml-1">
                          ({item.capital_basis === "at_cost" ? "cost" : "retail"})
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right tabular text-text-secondary">
                        {item.days_since_last_sale !== null && item.days_since_last_sale !== undefined
                          ? `${item.days_since_last_sale} days`
                          : "Never"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Dual Column: Top 10 Products & Category Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Products */}
          <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs">
            <h2 className="text-base font-bold text-text mb-1">Top Products by Revenue</h2>
            <p className="text-xs text-text-muted mb-4">Leading revenue generators and margins</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-text-muted font-semibold">
                  <tr>
                    <th className="py-2 px-3">Product</th>
                    <th className="py-2 px-3 text-center">Units</th>
                    <th className="py-2 px-3 text-right">Revenue</th>
                    <th className="py-2 px-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {!topProducts || topProducts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-text-muted">
                        No product sales recorded yet.
                      </td>
                    </tr>
                  ) : (
                    topProducts.map((p) => (
                      <tr key={p.product_id}>
                        <td className="py-2.5 px-3 font-semibold text-text">{p.name}</td>
                        <td className="py-2.5 px-3 text-center tabular">{p.units_sold}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular text-text">
                          ₹{p.revenue.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular text-accent">
                          {p.revenue_share_pct}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Category Performance */}
          <div className="bg-surface p-6 rounded-2xl border border-border shadow-xs">
            <h2 className="text-base font-bold text-text mb-1">Category Contribution</h2>
            <p className="text-xs text-text-muted mb-4">Revenue breakdown across catalog departments</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-subtle border-b border-border text-text-muted font-semibold">
                  <tr>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3 text-center">SKUs</th>
                    <th className="py-2 px-3 text-right">Revenue</th>
                    <th className="py-2 px-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {!categories || categories.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-text-muted">
                        No department sales recorded yet.
                      </td>
                    </tr>
                  ) : (
                    categories.map((c) => (
                      <tr key={c.category_id}>
                        <td className="py-2.5 px-3 font-semibold text-text">{c.name}</td>
                        <td className="py-2.5 px-3 text-center tabular">{c.product_count}</td>
                        <td className="py-2.5 px-3 text-right font-bold tabular text-text">
                          ₹{c.revenue.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular text-accent">
                          {c.revenue_share_pct}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
