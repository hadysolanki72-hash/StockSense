# StockSense Analytics & Reporting Specification (ANALYTICS.md)

This document formalizes all business intelligence mathematical formulations, period grouping behaviors, edge-case handlings, and assumptions implemented within `backend/app/services/analytics_service.py`.

---

## 1. Core Principles
1. **Net Revenue Definition:** Revenue is strictly defined as `SUM(line_total)` across completed `SALE` transactions minus `SUM(line_total)` from linked `REFUND` transactions, net of discounts. Taxes are calculated and reported separately; revenue is never conflated with tax collected or wholesale cost.
2. **Gross Margin vs Revenue:** Margin is computed strictly as:
   $$\text{Gross Margin} = \text{Net Revenue} - \text{COGS}$$
   Gross margin is displayed if and only if valid `cost_price` (or `unit_cost_at_sale`) data exists for all underlying items. Where cost data is absent, the metric displays `"n/a"`, preventing distorted profitability metrics.
3. **Tenant Timezone Grouping:** All calendar date bucketing (day, week, month) converts UTC timestamps to the tenant's configured timezone (default: `Asia/Kolkata`) prior to grouping.

---

## 2. Sales Trend & Period Granularity (FR-13)

### Aggregation Buckets
- `day`: Truncates transactions by calendar day `YYYY-MM-DD`.
- `week`: Truncates by ISO 8601 week number `YYYY-Www`.
- `month`: Truncates by calendar month `YYYY-MM`.

### Gap-Filling Requirement
SQL `GROUP BY` naturally omits days with zero sales. The `analytics_service` generates a continuous date sequence for the requested interval `[from_date, to_date]` and zero-fills missing buckets:
```python
# Guaranteed continuous series: zero missing bars in charts
{
    "date": "2026-10-15",
    "revenue": 0.00,
    "transaction_count": 0,
    "units_sold": 0
}
```

---

## 3. Revenue Comparison & Period Growth (FR-16)

### Mathematical Formula
Given Period A (Baseline) and Period B (Current):
$$\Delta\% = \frac{\text{Revenue}_B - \text{Revenue}_A}{\text{Revenue}_A} \times 100$$

### Zero Baseline & Edge Case Rules
1. **$\text{Revenue}_A = 0$ and $\text{Revenue}_B > 0$:**
   - Division by zero yields undefined growth.
   - Return `change_pct = null`, `is_new = true`. The UI renders `+ New` rather than `+Infinity%` or `NaN`.
2. **$\text{Revenue}_A = 0$ and $\text{Revenue}_B = 0$:**
   - Return `change_pct = 0.00`, `is_new = false`.
3. **$\text{Revenue}_A > 0$ and $\text{Revenue}_B = 0$:**
   - Return `change_pct = -100.00%`.

---

## 4. Inventory Turnover Rate (FR-14)

### Formulation (Cost-Basis)
$$\text{Inventory Turnover} = \frac{\text{Cost of Goods Sold (COGS)}}{\text{Average Inventory Value at Cost}}$$
Where:
- $\text{COGS} = \sum (\text{quantity} \times \text{unit\_cost\_at\_sale}) - \sum_{\text{refunds}} (\text{quantity} \times \text{unit\_cost\_at\_sale})$
- $\text{Average Inventory Value} = \frac{\text{Opening Inventory Value} + \text{Closing Inventory Value}}{2}$
- Opening and closing stock values are reconstructed from `inventory_movements` deltas and `products.cost_price`.

### Units-Basis Fallback
If any item lacks `cost_price`, the service falls back to a units-based ratio:
$$\text{Turnover}_{\text{units}} = \frac{\text{Total Units Sold}}{\text{Average Units on Hand}}$$
The API explicitly flags `basis = "units"` or `basis = "cost"`.

---

## 5. Dead Stock Analysis & Capital Lockup (FR-15)

Identifies unsold inventory tying up working capital over a configurable threshold window $N$ (default: 90 days).

### Tri-State Classification Engine
For each active product with `stock_quantity > 0`:
1. `NEVER_SOLD`:
   - Product creation date $> N$ days ago, AND
   - Total lifetime sales count $= 0$.
2. `NO_RECENT_SALES`:
   - Product has sales in historical record, BUT
   - Most recent sale date $> N$ days ago.
3. `INSUFFICIENT_HISTORY`:
   - Product creation date $\le N$ days ago, AND
   - No sales recorded yet.
   - *Behavior:* Excluded from dead stock penalties; surfaced as "Newly Introduced".

### Capital Lockup Metric
$$\text{Capital Locked} = \text{stock\_quantity} \times \text{cost\_price}$$
If `cost_price` is null, retail valuation ($\text{stock\_quantity} \times \text{unit\_price}$) is reported with an `"at_retail"` flag.
