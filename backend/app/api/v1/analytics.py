"""StockSense Advanced Analytics & BI Router."""

from datetime import date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.tenant import TenantContext, get_tenant_session, require_role
from app.schemas.analytics import (
    CategoryPerformanceItem,
    DeadStockItem,
    InventoryTurnoverItem,
    RevenueComparisonOut,
    SalesTrendPoint,
    TopProductItem
)
from app.services.analytics_service import AnalyticsService

router = APIRouter(tags=["Analytics & BI"])


@router.get("/analytics/sales-trend", response_model=List[SalesTrendPoint])
@router.get("/analytics/sales-trends", response_model=List[SalesTrendPoint])
def get_sales_trend(
    granularity: str = Query("day", pattern="^(day|week|month)$"),
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Retrieve sales trends with gapless period bucketing and tenant timezone handling."""
    return AnalyticsService.get_sales_trends(
        db=db,
        tenant_id=ctx.tenant_id,
        granularity=granularity,
        from_date=from_date,
        to_date=to_date
    )


@router.get("/analytics/revenue-comparison", response_model=RevenueComparisonOut)
def get_revenue_comparison(
    period_a_from: Optional[date] = Query(None),
    period_a_to: Optional[date] = Query(None),
    period_b_from: Optional[date] = Query(None),
    period_b_to: Optional[date] = Query(None),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Compare revenue performance between two time periods with safe zero-baseline growth rules."""
    today = date.today()
    if not period_b_to:
        period_b_to = today
    if not period_b_from:
        period_b_from = today - timedelta(days=29)
    if not period_a_to:
        period_a_to = period_b_from - timedelta(days=1)
    if not period_a_from:
        period_a_from = period_a_to - timedelta(days=29)

    return AnalyticsService.get_revenue_comparison(
        db=db,
        tenant_id=ctx.tenant_id,
        period_a_from=period_a_from,
        period_a_to=period_a_to,
        period_b_from=period_b_from,
        period_b_to=period_b_to
    )


@router.get("/analytics/inventory-turnover", response_model=List[InventoryTurnoverItem])
def get_inventory_turnover(
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    group_by: str = Query("product", pattern="^(product|category)$"),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Compute inventory velocity (COGS / Average Inventory Value) with units fallback."""
    return AnalyticsService.get_inventory_turnover(
        db=db,
        tenant_id=ctx.tenant_id,
        from_date=from_date,
        to_date=to_date,
        group_by=group_by
    )


@router.get("/analytics/dead-stock", response_model=List[DeadStockItem])
def get_dead_stock(
    days: int = Query(90, ge=1, le=365, description="Configurable staleness threshold in days"),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Tri-state dead stock analysis identifying idle working capital."""
    return AnalyticsService.get_dead_stock(
        db=db,
        tenant_id=ctx.tenant_id,
        days=days
    )


@router.get("/analytics/top-products", response_model=List[TopProductItem])
def get_top_products(
    limit: int = Query(10, ge=1, le=50),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    return AnalyticsService.get_top_products(db, ctx.tenant_id, limit)


@router.get("/analytics/category-performance", response_model=List[CategoryPerformanceItem])
def get_category_performance(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    return AnalyticsService.get_category_performance(db, ctx.tenant_id)
