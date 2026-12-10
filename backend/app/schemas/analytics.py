"""StockSense Analytics & Executive Dashboard Schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, model_validator


class DashboardSummaryOut(BaseModel):
    today_sales_revenue: float
    today_sales_count: int
    current_month_revenue: float
    month_over_month_change_pct: Optional[float] = None
    month_is_new: bool = False
    total_inventory_valuation_at_cost: Optional[float] = None
    total_inventory_valuation_at_retail: float
    active_stock_alerts_count: int
    total_products_count: int

    # Frontend aliases
    today_revenue: Optional[float] = None
    today_transactions_count: Optional[int] = None
    mom_revenue_growth_pct: Optional[float] = None
    is_new_revenue_baseline: Optional[bool] = False
    inventory_valuation_retail: Optional[float] = None
    inventory_valuation_cost: Optional[float] = None
    active_low_stock_alerts_count: Optional[int] = None

    @model_validator(mode="before")
    @classmethod
    def populate_aliases(cls, data):
        if isinstance(data, dict):
            if "today_revenue" not in data or data["today_revenue"] is None:
                data["today_revenue"] = data.get("today_sales_revenue", 0.0)
            if "today_transactions_count" not in data or data["today_transactions_count"] is None:
                data["today_transactions_count"] = data.get("today_sales_count", 0)
            if "mom_revenue_growth_pct" not in data or data["mom_revenue_growth_pct"] is None:
                data["mom_revenue_growth_pct"] = data.get("month_over_month_change_pct")
            if "is_new_revenue_baseline" not in data or data["is_new_revenue_baseline"] is None:
                data["is_new_revenue_baseline"] = data.get("month_is_new", False)
            if "inventory_valuation_retail" not in data or data["inventory_valuation_retail"] is None:
                data["inventory_valuation_retail"] = data.get("total_inventory_valuation_at_retail", 0.0)
            if "inventory_valuation_cost" not in data or data["inventory_valuation_cost"] is None:
                data["inventory_valuation_cost"] = data.get("total_inventory_valuation_at_cost")
            if "active_low_stock_alerts_count" not in data or data["active_low_stock_alerts_count"] is None:
                data["active_low_stock_alerts_count"] = data.get("active_stock_alerts_count", 0)
        return data


class RecentActivityItem(BaseModel):
    id: UUID
    timestamp: datetime
    type: str  # 'SALE' | 'ADJUSTMENT' | 'ALERT' | 'AUDIT'
    title: str
    description: str
    actor_name: Optional[str] = None


class SalesTrendPoint(BaseModel):
    bucket: str  # Formatted Date (day/week/month)
    revenue: float
    transaction_count: int
    units_sold: int


class RevenueComparisonOut(BaseModel):
    period_a_label: str
    period_a_revenue: float
    period_b_label: str
    period_b_revenue: float
    absolute_change: float
    change_pct: Optional[float] = None
    is_new: bool = False


class InventoryTurnoverItem(BaseModel):
    id: UUID
    name: str
    sku: Optional[str] = None
    category_name: Optional[str] = None
    cogs: float
    average_inventory_value: float
    turnover_ratio: Optional[float] = None
    units_sold: int
    average_units_on_hand: float
    basis: str  # 'cost' | 'units'


class DeadStockItem(BaseModel):
    product_id: UUID
    name: str
    sku: str
    category_name: Optional[str] = None
    classification: str  # 'NEVER_SOLD' | 'NO_RECENT_SALES' | 'INSUFFICIENT_HISTORY'
    stock_quantity: int
    unit_cost: Optional[float] = None
    unit_price: float
    capital_locked: float
    capital_basis: str  # 'at_cost' | 'at_retail'
    days_since_last_sale: Optional[int] = None
    last_sale_date: Optional[datetime] = None


class TopProductItem(BaseModel):
    product_id: UUID
    name: str
    sku: str
    category_name: Optional[str] = None
    units_sold: int
    revenue: float
    revenue_share_pct: float
    gross_margin_pct: Optional[float] = None  # None if cost missing


class CategoryPerformanceItem(BaseModel):
    category_id: UUID
    name: str
    units_sold: int
    revenue: float
    product_count: int
    revenue_share_pct: float
