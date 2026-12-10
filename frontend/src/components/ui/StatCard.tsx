"use client";

import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subValue?: string;
  changePct?: number | null;
  isNew?: boolean;
  changeLabel?: string;
  icon?: React.ReactNode;
  variant?: "default" | "alert";
}

export function StatCard({
  title,
  value,
  subValue,
  changePct,
  isNew,
  changeLabel = "vs last period",
  icon,
  variant = "default",
}: StatCardProps) {
  const isPositive = typeof changePct === "number" && changePct > 0;
  const isNegative = typeof changePct === "number" && changePct < 0;
  const isNeutral = typeof changePct === "number" && changePct === 0;

  return (
    <div
      className={`bg-surface rounded-xl border p-5 shadow-xs transition-shadow hover:shadow-md ${
        variant === "alert"
          ? "border-warning-border bg-warning-bg/30"
          : "border-border"
      }`}
    >
      <div className="flex items-center justify-between">
        {/* §4 & §7.4 overline typography */}
        <span className="text-overline uppercase text-text-muted">
          {title}
        </span>
        {icon && (
          <div className="p-2 rounded-lg bg-surface-subtle text-accent border border-border">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2.5">
        {/* §4 & §7.4 h1 typography with data-kpi-value */}
        <div data-kpi-value className="text-h1 tabular text-text tracking-tight">
          {value}
        </div>
        {subValue && (
          <div className="text-caption text-text-muted mt-0.5">{subValue}</div>
        )}
      </div>

      {(typeof changePct === "number" || isNew) && (
        <div className="mt-3 flex items-center text-caption">
          {isNew ? (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm bg-success-bg text-success-text font-medium tabular">
              New
            </span>
          ) : isPositive ? (
            <span className="inline-flex items-center text-success-text font-semibold gap-0.5 tabular">
              <TrendingUp className="w-3.5 h-3.5" />+{changePct}%
            </span>
          ) : isNegative ? (
            <span className="inline-flex items-center text-danger-text font-semibold gap-0.5 tabular">
              <TrendingDown className="w-3.5 h-3.5" />
              {changePct}%
            </span>
          ) : (
            <span className="inline-flex items-center text-text-muted font-medium gap-0.5 tabular">
              <Minus className="w-3.5 h-3.5" /> 0.0%
            </span>
          )}
          <span className="text-text-muted ml-1.5 truncate">{changeLabel}</span>
        </div>
      )}
    </div>
  );
}
