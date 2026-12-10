"use client";

import React, { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  BarChart3,
  LineChart as LineIcon,
  Activity,
  ShoppingBag,
  PackageCheck,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  SlidersHorizontal,
} from "lucide-react";
import { SalesTrendPoint } from "@/lib/api";

export type Granularity = "day" | "week" | "month";
export type MetricType = "revenue" | "transactions" | "units" | "aov" | "combo";
export type ChartStyle = "area" | "bar" | "line";

export interface EnrichedTrendPoint extends SalesTrendPoint {
  aov: number;
  displayDate: string;
  fullDate: string;
}

interface BusinessAnalysisGraphProps {
  data: SalesTrendPoint[] | undefined;
  isLoading: boolean;
  granularity: Granularity;
  onGranularityChange: (g: Granularity) => void;
}

export function BusinessAnalysisGraph({
  data = [],
  isLoading,
  granularity,
  onGranularityChange,
}: BusinessAnalysisGraphProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricType>("revenue");
  const [chartStyle, setChartStyle] = useState<ChartStyle>("area");
  const [showAverageBenchmark, setShowAverageBenchmark] = useState<boolean>(true);
  const [selectedDataPoint, setSelectedDataPoint] = useState<EnrichedTrendPoint | null>(null);

  // Helper date formatter
  const formatBucketLabel = (bucket: string, isFull: boolean = false) => {
    if (!bucket) return "";
    try {
      if (granularity === "day") {
        const parts = bucket.split("-");
        if (parts.length === 3) {
          const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
          if (isFull) {
            return d.toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
            });
          }
          return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
        }
      } else if (granularity === "week") {
        const [year, weekPart] = bucket.split("-W");
        if (isFull) {
          return `Week ${weekPart}, ${year}`;
        }
        return `W${weekPart}`;
      } else if (granularity === "month") {
        const [year, month] = bucket.split("-");
        const d = new Date(Number(year), Number(month) - 1, 1);
        if (isFull) {
          return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
        }
        return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      }
    } catch {
      return bucket;
    }
    return bucket;
  };

  // Enriched points with AOV
  const enrichedData = useMemo(() => {
    return (data || []).map((pt) => {
      const aov = pt.transaction_count > 0 ? pt.revenue / pt.transaction_count : 0;
      return {
        ...pt,
        aov: Number(aov.toFixed(2)),
        displayDate: formatBucketLabel(pt.bucket, false),
        fullDate: formatBucketLabel(pt.bucket, true),
      };
    });
  }, [data, granularity]);

  // Compute KPI aggregates across the window
  const aggregates = useMemo(() => {
    if (!enrichedData.length) {
      return {
        totalRevenue: 0,
        avgRevenue: 0,
        totalTransactions: 0,
        totalUnits: 0,
        overallAov: 0,
        peakPoint: null as (typeof enrichedData)[0] | null,
        growthPct: 0,
      };
    }

    const totalRev = enrichedData.reduce((s, p) => s + p.revenue, 0);
    const totalTx = enrichedData.reduce((s, p) => s + p.transaction_count, 0);
    const totalU = enrichedData.reduce((s, p) => s + p.units_sold, 0);
    const avgRev = totalRev / enrichedData.length;
    const overallAov = totalTx > 0 ? totalRev / totalTx : 0;

    let peak = enrichedData[0];
    enrichedData.forEach((p) => {
      if (p.revenue > peak.revenue) peak = p;
    });

    // Trend direction: compare first half vs second half
    const half = Math.floor(enrichedData.length / 2);
    let growth = 0;
    if (half > 0) {
      const firstHalfRev = enrichedData.slice(0, half).reduce((s, p) => s + p.revenue, 0) / half;
      const secondHalfRev = enrichedData.slice(half).reduce((s, p) => s + p.revenue, 0) / (enrichedData.length - half);
      if (firstHalfRev > 0) {
        growth = ((secondHalfRev - firstHalfRev) / firstHalfRev) * 100;
      }
    }

    return {
      totalRevenue: totalRev,
      avgRevenue: avgRev,
      totalTransactions: totalTx,
      totalUnits: totalU,
      overallAov,
      peakPoint: peak,
      growthPct: growth,
    };
  }, [enrichedData]);

  // Current metric value for benchmark reference line
  const benchmarkValue = useMemo(() => {
    if (!enrichedData.length) return 0;
    if (selectedMetric === "revenue") return aggregates.avgRevenue;
    if (selectedMetric === "transactions") return aggregates.totalTransactions / enrichedData.length;
    if (selectedMetric === "units") return aggregates.totalUnits / enrichedData.length;
    if (selectedMetric === "aov") return aggregates.overallAov;
    return aggregates.avgRevenue;
  }, [selectedMetric, aggregates, enrichedData.length]);

  // Metric color tokens
  const metricConfigs = {
    revenue: {
      name: "Net Revenue",
      unit: "₹",
      color: "#4F46E5",
      accentGrad: "#4F46E5",
      isCurrency: true,
      dataKey: "revenue",
    },
    transactions: {
      name: "Transactions",
      unit: " orders",
      color: "#059669",
      accentGrad: "#10B981",
      isCurrency: false,
      dataKey: "transaction_count",
    },
    units: {
      name: "Units Sold",
      unit: " units",
      color: "#D97706",
      accentGrad: "#F59E0B",
      isCurrency: false,
      dataKey: "units_sold",
    },
    aov: {
      name: "Average Order Value",
      unit: "₹",
      color: "#7C3AED",
      accentGrad: "#8B5CF6",
      isCurrency: true,
      dataKey: "aov",
    },
    combo: {
      name: "Revenue & Orders",
      unit: "₹",
      color: "#4F46E5",
      accentGrad: "#4F46E5",
      isCurrency: true,
      dataKey: "revenue",
    },
  };

  const activeMetricConfig = metricConfigs[selectedMetric];

  // Custom Rich Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const pt = payload[0].payload as (typeof enrichedData)[0];

    const isAboveAvg = pt.revenue >= aggregates.avgRevenue;
    const diffPct =
      aggregates.avgRevenue > 0
        ? Math.abs(((pt.revenue - aggregates.avgRevenue) / aggregates.avgRevenue) * 100).toFixed(1)
        : "0.0";

    return (
      <div className="bg-surface p-3.5 rounded-xl border border-border shadow-lg text-text text-xs space-y-2 min-w-[210px] animate-in fade-in zoom-in-95 duration-100">
        <div className="flex items-center justify-between border-b border-border pb-1.5">
          <span className="font-bold text-text">{pt.fullDate}</span>
          <span className="text-[10px] font-mono uppercase bg-surface-subtle px-1.5 py-0.5 rounded text-text-muted">
            {granularity}
          </span>
        </div>

        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between">
            <span className="text-text-muted flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent"></span>
              Net Revenue:
            </span>
            <span className="font-bold tabular text-text">₹{pt.revenue.toFixed(2)}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Orders / Txns:
            </span>
            <span className="font-semibold tabular text-text">{pt.transaction_count}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              Units Moved:
            </span>
            <span className="font-semibold tabular text-text">{pt.units_sold}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-text-muted flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500"></span>
              Avg Basket (AOV):
            </span>
            <span className="font-semibold tabular text-text">₹{pt.aov.toFixed(2)}</span>
          </div>
        </div>

        {/* Benchmark Delta Tag */}
        <div className="pt-2 border-t border-border flex items-center justify-between text-[11px]">
          <span className="text-text-muted">Vs. Window Average:</span>
          <span
            className={`font-semibold flex items-center gap-0.5 ${
              isAboveAvg ? "text-success-text" : "text-warning-text"
            }`}
          >
            {isAboveAvg ? (
              <ArrowUpRight className="w-3 h-3 text-success" />
            ) : (
              <ArrowDownRight className="w-3 h-3 text-warning" />
            )}
            {diffPct}% {isAboveAvg ? "above" : "below"}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden transition-all">
      {/* 1. Header Toolbar: Title, Granularity Switcher, Metric Switcher & Chart View Controls */}
      <div className="p-5 border-b border-border space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-accent-subtle text-accent-text border border-accent/20">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-text">
                Revenue Growth Trend &amp; Business Intelligence
              </h2>
            </div>
            <p className="text-xs text-text-muted mt-1">
              Interactive sales analytics modeling {granularity === "day" ? "daily continuous cashflows" : granularity === "week" ? "weekly velocity & order run-rate" : "monthly GAAP growth cycles"} with benchmark overlays.
            </p>
          </div>

          {/* Granularity & View Controls Group */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Day / Week / Month Granularity Pills */}
            <div className="flex items-center bg-surface-subtle p-1 rounded-xl border border-border">
              {(["day", "week", "month"] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    onGranularityChange(g);
                    setSelectedDataPoint(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                    granularity === g
                      ? "bg-surface text-accent shadow-xs border border-border/80 font-bold"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 opacity-70" />
                    {g === "day" ? "Day (30D)" : g === "week" ? "Week (12W)" : "Month (12M)"}
                  </span>
                </button>
              ))}
            </div>

            {/* Chart Type Selector: Area / Bar / Line */}
            <div className="flex items-center bg-surface-subtle p-1 rounded-xl border border-border">
              <button
                onClick={() => setChartStyle("area")}
                title="Area Chart"
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  chartStyle === "area"
                    ? "bg-surface text-accent shadow-xs border border-border/80"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setChartStyle("bar")}
                title="Bar Chart"
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  chartStyle === "bar"
                    ? "bg-surface text-accent shadow-xs border border-border/80"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setChartStyle("line")}
                title="Line Chart"
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  chartStyle === "line"
                    ? "bg-surface text-accent shadow-xs border border-border/80"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <LineIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Toggle Average Benchmark Line */}
            <button
              onClick={() => setShowAverageBenchmark(!showAverageBenchmark)}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                showAverageBenchmark
                  ? "bg-accent-subtle border-accent/30 text-accent font-semibold"
                  : "bg-surface-subtle border-border text-text-muted hover:text-text"
              }`}
              title="Toggle horizontal benchmark line for period average"
            >
              <Target className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Benchmark</span>
            </button>
          </div>
        </div>

        {/* 2. Interactive Metric Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mr-1">
            Analyze Metric:
          </span>

          <button
            onClick={() => setSelectedMetric("revenue")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedMetric === "revenue"
                ? "bg-accent text-white shadow-xs font-bold"
                : "bg-surface-subtle border border-border text-text-secondary hover:text-text hover:bg-surface"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-white/80"></span>
            Net Revenue (₹)
          </button>

          <button
            onClick={() => setSelectedMetric("transactions")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedMetric === "transactions"
                ? "bg-emerald-600 text-white shadow-xs font-bold"
                : "bg-surface-subtle border border-border text-text-secondary hover:text-text hover:bg-surface"
            }`}
          >
            <ShoppingBag className="w-3 h-3" />
            Orders Count
          </button>

          <button
            onClick={() => setSelectedMetric("units")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedMetric === "units"
                ? "bg-amber-600 text-white shadow-xs font-bold"
                : "bg-surface-subtle border border-border text-text-secondary hover:text-text hover:bg-surface"
            }`}
          >
            <PackageCheck className="w-3 h-3" />
            Units Sold
          </button>

          <button
            onClick={() => setSelectedMetric("aov")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedMetric === "aov"
                ? "bg-purple-600 text-white shadow-xs font-bold"
                : "bg-surface-subtle border border-border text-text-secondary hover:text-text hover:bg-surface"
            }`}
          >
            <Sparkles className="w-3 h-3" />
            Avg Basket (AOV)
          </button>

          <button
            onClick={() => setSelectedMetric("combo")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              selectedMetric === "combo"
                ? "bg-slate-800 text-white shadow-xs font-bold"
                : "bg-surface-subtle border border-border text-text-secondary hover:text-text hover:bg-surface"
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            Dual Combo (Rev + Orders)
          </button>
        </div>
      </div>

      {/* 3. Live Analytical Ribbon (Dynamic KPI Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-border border-b border-border bg-surface-subtle/50 text-xs">
        <div className="p-3.5 px-5">
          <div className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">
            Total Window Revenue
          </div>
          <div className="text-base font-bold tabular text-text mt-0.5">
            ₹{aggregates.totalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            across {enrichedData.length} {granularity} periods
          </div>
        </div>

        <div className="p-3.5 px-5">
          <div className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">
            Average per {granularity}
          </div>
          <div className="text-base font-bold tabular text-accent mt-0.5">
            ₹{aggregates.avgRevenue.toFixed(2)}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            {aggregates.totalTransactions} total customer checkouts
          </div>
        </div>

        <div className="p-3.5 px-5">
          <div className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">
            Peak Velocity Period
          </div>
          <div className="text-base font-bold tabular text-success-text mt-0.5 truncate">
            {aggregates.peakPoint ? `₹${aggregates.peakPoint.revenue.toFixed(2)}` : "—"}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5 truncate">
            {aggregates.peakPoint ? aggregates.peakPoint.fullDate : "—"}
          </div>
        </div>

        <div className="p-3.5 px-5">
          <div className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">
            Overall Window AOV
          </div>
          <div className="text-base font-bold tabular text-purple-600 dark:text-purple-400 mt-0.5">
            ₹{aggregates.overallAov.toFixed(2)}
          </div>
          <div className="text-[10px] text-text-muted mt-0.5">
            {aggregates.totalUnits} items dispensed
          </div>
        </div>
      </div>

      {/* 4. Chart Canvas */}
      <div className="p-5">
        <div className="h-80 w-full">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-text-muted">
              <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
              <span>Compiling {granularity} analytical trend model...</span>
            </div>
          ) : !enrichedData || enrichedData.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-xs text-text-muted gap-1">
              <Calendar className="w-8 h-8 text-border-strong mb-1" />
              <span className="font-semibold text-text">No data points for this window</span>
              <span>Execute transactions in Point of Sale to populate live analytical models.</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {selectedMetric === "combo" ? (
                /* Dual Axis Composed Chart */
                <ComposedChart
                  data={enrichedData}
                  margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
                  onClick={(e: any) => {
                    if (e?.activePayload?.[0]?.payload) {
                      setSelectedDataPoint(e.activePayload[0].payload as EnrichedTrendPoint);
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="comboGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="displayDate"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  />
                  {/* Left Y-Axis for Revenue */}
                  <YAxis
                    yAxisId="left"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                    tickFormatter={(val) => `₹${val}`}
                  />
                  {/* Right Y-Axis for Orders Count */}
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                    tickFormatter={(val) => `${val} tx`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    wrapperStyle={{ fontSize: "12px", color: "var(--text-secondary)" }}
                  />
                  {showAverageBenchmark && (
                    <ReferenceLine
                      yAxisId="left"
                      y={aggregates.avgRevenue}
                      stroke="#64748B"
                      strokeDasharray="4 4"
                      label={{
                        value: `Avg Rev: ₹${aggregates.avgRevenue.toFixed(0)}`,
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "insideTopLeft",
                      }}
                    />
                  )}
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="revenue"
                    name="Net Revenue (₹)"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#comboGrad)"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="transaction_count"
                    name="Orders Count"
                    stroke="#10B981"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#10B981" }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              ) : chartStyle === "bar" ? (
                /* Bar Chart */
                <BarChart
                  data={enrichedData}
                  margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
                  onClick={(e: any) => {
                    if (e?.activePayload?.[0]?.payload) {
                      setSelectedDataPoint(e.activePayload[0].payload as EnrichedTrendPoint);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="displayDate"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                    tickFormatter={(val) =>
                      activeMetricConfig.isCurrency ? `₹${val}` : `${val}`
                    }
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {showAverageBenchmark && (
                    <ReferenceLine
                      y={benchmarkValue}
                      stroke="#64748B"
                      strokeDasharray="4 4"
                      label={{
                        value: `Avg: ${activeMetricConfig.isCurrency ? "₹" : ""}${benchmarkValue.toFixed(1)}`,
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "insideTopLeft",
                      }}
                    />
                  )}
                  <Bar
                    dataKey={activeMetricConfig.dataKey}
                    name={activeMetricConfig.name}
                    fill={activeMetricConfig.color}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              ) : chartStyle === "line" ? (
                /* Line Chart */
                <LineChart
                  data={enrichedData}
                  margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
                  onClick={(e: any) => {
                    if (e?.activePayload?.[0]?.payload) {
                      setSelectedDataPoint(e.activePayload[0].payload as EnrichedTrendPoint);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="displayDate"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                    tickFormatter={(val) =>
                      activeMetricConfig.isCurrency ? `₹${val}` : `${val}`
                    }
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {showAverageBenchmark && (
                    <ReferenceLine
                      y={benchmarkValue}
                      stroke="#64748B"
                      strokeDasharray="4 4"
                      label={{
                        value: `Avg: ${activeMetricConfig.isCurrency ? "₹" : ""}${benchmarkValue.toFixed(1)}`,
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "insideTopLeft",
                      }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey={activeMetricConfig.dataKey}
                    name={activeMetricConfig.name}
                    stroke={activeMetricConfig.color}
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: activeMetricConfig.color }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              ) : (
                /* Area Chart */
                <AreaChart
                  data={enrichedData}
                  margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
                  onClick={(e: any) => {
                    if (e?.activePayload?.[0]?.payload) {
                      setSelectedDataPoint(e.activePayload[0].payload as EnrichedTrendPoint);
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="metricGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={activeMetricConfig.accentGrad} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={activeMetricConfig.accentGrad} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="displayDate"
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: "var(--border)" }}
                    tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                    tickFormatter={(val) =>
                      activeMetricConfig.isCurrency ? `₹${val}` : `${val}`
                    }
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {showAverageBenchmark && (
                    <ReferenceLine
                      y={benchmarkValue}
                      stroke="#64748B"
                      strokeDasharray="4 4"
                      label={{
                        value: `Avg: ${activeMetricConfig.isCurrency ? "₹" : ""}${benchmarkValue.toFixed(1)}`,
                        fill: "var(--text-muted)",
                        fontSize: 10,
                        position: "insideTopLeft",
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey={activeMetricConfig.dataKey}
                    name={activeMetricConfig.name}
                    stroke={activeMetricConfig.color}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#metricGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          )}
        </div>

        {/* 5. Clickable Drilldown Banner */}
        {selectedDataPoint && (
          <div className="mt-4 p-3 bg-accent-subtle rounded-xl border border-accent/20 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <span className="font-bold text-accent-text">Inspected {granularity.toUpperCase()} Point:</span>
              <span className="font-semibold text-text">{selectedDataPoint.fullDate}</span>
            </div>
            <div className="flex items-center gap-4 tabular">
              <span>
                <strong className="text-text">Revenue:</strong> ₹{selectedDataPoint.revenue.toFixed(2)}
              </span>
              <span>
                <strong className="text-text">Orders:</strong> {selectedDataPoint.transaction_count}
              </span>
              <span>
                <strong className="text-text">Units:</strong> {selectedDataPoint.units_sold}
              </span>
              <span>
                <strong className="text-text">AOV:</strong> ₹{selectedDataPoint.aov.toFixed(2)}
              </span>
            </div>
            <button
              onClick={() => setSelectedDataPoint(null)}
              className="text-text-muted hover:text-text cursor-pointer text-[11px] underline"
            >
              Clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default BusinessAnalysisGraph;
