"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  AlertTriangle,
  CheckCircle2,
  Boxes,
  TrendingUp,
  Clock,
  ArrowRight,
} from "lucide-react";
import { api, StockAlert } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export default function AlertsPage() {
  const queryClient = useQueryClient();
  const { activeTenant } = useAuth();
  const [tab, setTab] = useState<"active" | "resolved">("active");

  const { data: rawAlerts, isLoading } = useQuery<StockAlert[]>({
    queryKey: ["stock-alerts", activeTenant?.tenant_id, tab],
    queryFn: () => api.alerts.list(tab === "resolved"),
    enabled: Boolean(activeTenant?.tenant_id),
  });

  // Designer Spec §6: Out of stock (critical) shown first, low stock (reorder) shown second
  const alerts = rawAlerts
    ? [...rawAlerts].sort((a, b) => {
        if (a.current_stock === 0 && b.current_stock !== 0) return -1;
        if (a.current_stock !== 0 && b.current_stock === 0) return 1;
        return 0;
      })
    : [];

  const resolveMutation = useMutation({
    mutationFn: (id: string) => api.alerts.resolve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface p-6 rounded-2xl border border-border shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
              Stock Alert Center
            </h1>
            <p className="text-xs sm:text-sm text-text-muted mt-1">
              Automated reorder triggers generated when inventory dips below minimum threshold
            </p>
          </div>

          <div className="flex items-center gap-2 bg-surface-subtle p-1 rounded-xl border border-border">
            <button
              onClick={() => setTab("active")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === "active"
                  ? "bg-surface text-accent shadow-2xs border border-border font-bold"
                  : "text-text-muted hover:text-text"
              }`}
            >
              Active Triggers
            </button>
            <button
              onClick={() => setTab("resolved")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === "resolved"
                  ? "bg-surface text-accent shadow-2xs border border-border font-bold"
                  : "text-text-muted hover:text-text"
              }`}
            >
              Resolved History
            </button>
          </div>
        </div>

        {/* Alerts List */}
        <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
          <div className="divide-y divide-border">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-text-muted">Loading alerts...</div>
            ) : !alerts || alerts.length === 0 ? (
              <div className="py-12 text-center text-xs text-text-muted">
                {tab === "active" ? (
                  <div className="flex flex-col items-center justify-center">
                    <CheckCircle2 className="w-10 h-10 text-success mb-2" />
                    <p className="font-bold text-text text-sm">All Stock Levels Healthy</p>
                    <p className="text-text-muted mt-1">
                      No products are currently at or below their reorder threshold.
                    </p>
                  </div>
                ) : (
                  "No resolved alert history available."
                )}
              </div>
            ) : (
              alerts.map((alert) => {
                const isCritical = alert.current_stock === 0;

                return (
                  <div
                    key={alert.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-surface-subtle transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`p-2.5 rounded-xl border mt-0.5 ${
                          isCritical
                            ? "bg-danger-bg text-danger-text border-danger-border"
                            : "bg-warning-bg text-warning-text border-warning-border"
                        }`}
                      >
                        <AlertTriangle className="w-5 h-5" />
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-text">{alert.product_name}</span>
                          <span className="text-[10px] font-mono text-text-muted px-1.5 py-0.5 rounded bg-surface-subtle border border-border">
                            {alert.sku}
                          </span>
                          <Badge variant={isCritical ? "out_of_stock" : "low_stock"} size="sm">
                            {isCritical ? "✕ Out of Stock" : "▲ Low Stock"}
                          </Badge>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-text-muted">
                          <span className="tabular font-medium">
                            Current Stock: <strong className="text-text">{alert.current_stock}</strong> / Reorder Level:{" "}
                            <strong className="text-text">{alert.reorder_threshold}</strong>
                          </span>
                          <span className="flex items-center gap-1 text-[11px]">
                            <Clock className="w-3 h-3 text-text-muted" />
                            Triggered on {new Date(alert.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <Link href={`/inventory`}>
                        <Button variant="secondary" size="sm" icon={<Boxes className="w-3.5 h-3.5" />}>
                          Restock in Inventory
                        </Button>
                      </Link>

                      {!alert.is_resolved && (
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={resolveMutation.isPending}
                          onClick={() => resolveMutation.mutate(alert.id)}
                          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                        >
                          Acknowledge
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
