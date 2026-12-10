"""StockSense Business Intelligence & Analytics Service.

Implements all analytical formulas, timezone-aware gap-filling, inventory turnover ratios,
dead stock tri-state classifications, and comparative revenue growth algorithms.
"""

from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID
import zoneinfo
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from app.models.alert import StockAlert
from app.models.audit import AuditLog
from app.models.category import Category
from app.models.product import InventoryMovement, Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.tenant import TenantSettings
from app.models.user import User
from app.schemas.analytics import (
    CategoryPerformanceItem,
    DashboardSummaryOut,
    DeadStockItem,
    InventoryTurnoverItem,
    RecentActivityItem,
    RevenueComparisonOut,
    SalesTrendPoint,
    TopProductItem
)


class AnalyticsService:
    @staticmethod
    def get_tenant_tz(db: Session, tenant_id: UUID) -> zoneinfo.ZoneInfo:
        tz_str = db.query(TenantSettings.timezone).filter(TenantSettings.tenant_id == tenant_id).scalar()
        try:
            return zoneinfo.ZoneInfo(tz_str or "Asia/Kolkata")
        except Exception:
            return zoneinfo.ZoneInfo("Asia/Kolkata")

    @staticmethod
    def get_dashboard_summary(db: Session, tenant_id: UUID) -> DashboardSummaryOut:
        tz = AnalyticsService.get_tenant_tz(db, tenant_id)
        now_local = datetime.now(tz)

        # Today's local date boundaries in UTC
        start_of_today_local = datetime.combine(now_local.date(), time.min, tzinfo=tz)
        start_of_today_utc = start_of_today_local.astimezone(timezone.utc)

        # Today's net revenue (SALE minus REFUND)
        today_sales = (
            db.query(SaleTransaction)
            .filter(
                SaleTransaction.tenant_id == tenant_id,
                SaleTransaction.created_at >= start_of_today_utc
            )
            .all()
        )
        today_rev = sum(float(s.total_amount) for s in today_sales if s.kind == "SALE") - sum(float(s.total_amount) for s in today_sales if s.kind == "REFUND")
        today_count = sum(1 for s in today_sales if s.kind == "SALE")

        # Current Month vs Previous Month
        first_of_this_month = datetime(now_local.year, now_local.month, 1, tzinfo=tz).astimezone(timezone.utc)
        if now_local.month == 1:
            first_of_last_month = datetime(now_local.year - 1, 12, 1, tzinfo=tz).astimezone(timezone.utc)
        else:
            first_of_last_month = datetime(now_local.year, now_local.month - 1, 1, tzinfo=tz).astimezone(timezone.utc)

        month_sales = (
            db.query(SaleTransaction)
            .filter(
                SaleTransaction.tenant_id == tenant_id,
                SaleTransaction.created_at >= first_of_last_month
            )
            .all()
        )

        curr_month_rev = 0.0
        prev_month_rev = 0.0
        for s in month_sales:
            amount = float(s.total_amount) if s.kind == "SALE" else -float(s.total_amount)
            s_dt = s.created_at.replace(tzinfo=timezone.utc) if s.created_at.tzinfo is None else s.created_at
            if s_dt >= first_of_this_month:
                curr_month_rev += amount
            else:
                prev_month_rev += amount

        # Safe percentage change rule (Section 9 / ANALYTICS.md)
        mom_change = None
        is_new = False
        if prev_month_rev <= 0:
            if curr_month_rev > 0:
                is_new = True
            else:
                mom_change = 0.0
        else:
            mom_change = round(((curr_month_rev - prev_month_rev) / prev_month_rev) * 100, 2)

        # Inventory valuation
        products = db.query(Product).filter(Product.tenant_id == tenant_id, Product.is_active.is_(True)).all()
        val_retail = sum(float(p.unit_price) * p.stock_quantity for p in products)
        has_costs = [p for p in products if p.cost_price is not None]
        val_cost = sum(float(p.cost_price) * p.stock_quantity for p in has_costs) if has_costs else None

        active_alerts = (
            db.query(StockAlert)
            .filter(StockAlert.tenant_id == tenant_id, StockAlert.resolved_at.is_(None))
            .count()
        )

        return DashboardSummaryOut(
            today_sales_revenue=round(max(0.0, today_rev), 2),
            today_sales_count=today_count,
            current_month_revenue=round(max(0.0, curr_month_rev), 2),
            month_over_month_change_pct=mom_change,
            month_is_new=is_new,
            total_inventory_valuation_at_cost=round(val_cost, 2) if val_cost is not None else None,
            total_inventory_valuation_at_retail=round(val_retail, 2),
            active_stock_alerts_count=active_alerts,
            total_products_count=len(products)
        )

    @staticmethod
    def get_recent_activity(db: Session, tenant_id: UUID, limit: int = 15) -> List[RecentActivityItem]:
        activities = []

        # Recent sales
        recent_sales = (
            db.query(SaleTransaction, User.full_name)
            .join(User, SaleTransaction.cashier_id == User.id)
            .filter(SaleTransaction.tenant_id == tenant_id)
            .order_by(SaleTransaction.created_at.desc())
            .limit(limit)
            .all()
        )
        for s, cashier_name in recent_sales:
            activities.append(
                RecentActivityItem(
                    id=s.id,
                    timestamp=s.created_at,
                    type="SALE",
                    title=f"{'Sale' if s.kind == 'SALE' else 'Refund'} #{s.invoice_number}",
                    description=f"₹{s.total_amount:.2f} via {s.payment_method}",
                    actor_name=cashier_name
                )
            )

        # Recent audit logs
        recent_audits = (
            db.query(AuditLog, User.full_name)
            .join(User, AuditLog.user_id == User.id)
            .filter(AuditLog.tenant_id == tenant_id)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
            .all()
        )
        for a, actor in recent_audits:
            activities.append(
                RecentActivityItem(
                    id=a.id,
                    timestamp=a.created_at,
                    type="AUDIT",
                    title=a.action.replace("_", " ").title(),
                    description=f"{a.entity_type.title()} update",
                    actor_name=actor
                )
            )

        # Sort combined stream by timestamp descending
        activities.sort(key=lambda x: x.timestamp, reverse=True)
        return activities[:limit]

    @staticmethod
    def get_sales_trends(
        db: Session,
        tenant_id: UUID,
        granularity: str = "day",  # 'day' | 'week' | 'month'
        from_date: Optional[date] = None,
        to_date: Optional[date] = None
    ) -> List[SalesTrendPoint]:
        """Continuous sales trend series with timezone-aware zero-gap filling."""
        tz = AnalyticsService.get_tenant_tz(db, tenant_id)
        now_local = datetime.now(tz).date()

        if not to_date:
            to_date = now_local
        if not from_date:
            if granularity == "month":
                from_date = to_date - timedelta(days=365)
            elif granularity == "week":
                from_date = to_date - timedelta(days=84)
            else:
                from_date = to_date - timedelta(days=29)

        start_dt = datetime.combine(from_date, time.min, tzinfo=tz).astimezone(timezone.utc)
        end_dt = datetime.combine(to_date, time.max, tzinfo=tz).astimezone(timezone.utc)

        # Query sales within window
        txns = (
            db.query(SaleTransaction)
            .filter(
                SaleTransaction.tenant_id == tenant_id,
                SaleTransaction.created_at >= start_dt,
                SaleTransaction.created_at <= end_dt
            )
            .all()
        )

        # Bucket mapping: bucket_key -> {revenue, transactions, units}
        bucket_data: Dict[str, Dict[str, Any]] = {}

        for txn in txns:
            txn_dt = txn.created_at.replace(tzinfo=timezone.utc) if txn.created_at.tzinfo is None else txn.created_at
            dt_local = txn_dt.astimezone(tz)
            if granularity == "month":
                b_key = dt_local.strftime("%Y-%m")
            elif granularity == "week":
                b_key = f"{dt_local.isocalendar()[0]}-W{dt_local.isocalendar()[1]:02d}"
            else:
                b_key = dt_local.strftime("%Y-%m-%d")

            if b_key not in bucket_data:
                bucket_data[b_key] = {"revenue": 0.0, "transactions": 0, "units": 0}

            net_rev = float(txn.total_amount) if txn.kind == "SALE" else -float(txn.total_amount)
            bucket_data[b_key]["revenue"] += net_rev
            if txn.kind == "SALE":
                bucket_data[b_key]["transactions"] += 1
                bucket_data[b_key]["units"] += sum(item.quantity for item in txn.items)

        # Continuous sequence generation to ensure zero missing buckets
        points: List[SalesTrendPoint] = []
        if granularity == "day":
            curr = from_date
            while curr <= to_date:
                key = curr.strftime("%Y-%m-%d")
                d = bucket_data.get(key, {"revenue": 0.0, "transactions": 0, "units": 0})
                points.append(
                    SalesTrendPoint(
                        bucket=key,
                        revenue=round(max(0.0, d["revenue"]), 2),
                        transaction_count=d["transactions"],
                        units_sold=d["units"]
                    )
                )
                curr += timedelta(days=1)
        elif granularity == "week":
            curr = from_date - timedelta(days=from_date.weekday())
            while curr <= to_date:
                iso_y, iso_w, _ = curr.isocalendar()
                key = f"{iso_y}-W{iso_w:02d}"
                if not points or points[-1].bucket != key:
                    d = bucket_data.get(key, {"revenue": 0.0, "transactions": 0, "units": 0})
                    points.append(
                        SalesTrendPoint(
                            bucket=key,
                            revenue=round(max(0.0, d["revenue"]), 2),
                            transaction_count=d["transactions"],
                            units_sold=d["units"]
                        )
                    )
                curr += timedelta(days=7)
        elif granularity == "month":
            curr_y = from_date.year
            curr_m = from_date.month
            end_y = to_date.year
            end_m = to_date.month
            while (curr_y < end_y) or (curr_y == end_y and curr_m <= end_m):
                key = f"{curr_y:04d}-{curr_m:02d}"
                d = bucket_data.get(key, {"revenue": 0.0, "transactions": 0, "units": 0})
                points.append(
                    SalesTrendPoint(
                        bucket=key,
                        revenue=round(max(0.0, d["revenue"]), 2),
                        transaction_count=d["transactions"],
                        units_sold=d["units"]
                    )
                )
                curr_m += 1
                if curr_m > 12:
                    curr_m = 1
                    curr_y += 1

        return points

    @staticmethod
    def get_revenue_comparison(
        db: Session,
        tenant_id: UUID,
        period_a_from: date,
        period_a_to: date,
        period_b_from: date,
        period_b_to: date
    ) -> RevenueComparisonOut:
        tz = AnalyticsService.get_tenant_tz(db, tenant_id)

        def calc_rev(d_from: date, d_to: date) -> float:
            s_dt = datetime.combine(d_from, time.min, tzinfo=tz).astimezone(timezone.utc)
            e_dt = datetime.combine(d_to, time.max, tzinfo=tz).astimezone(timezone.utc)
            txns = (
                db.query(SaleTransaction)
                .filter(
                    SaleTransaction.tenant_id == tenant_id,
                    SaleTransaction.created_at >= s_dt,
                    SaleTransaction.created_at <= e_dt
                )
                .all()
            )
            return sum(float(s.total_amount) if s.kind == "SALE" else -float(s.total_amount) for s in txns)

        rev_a = max(0.0, calc_rev(period_a_from, period_a_to))
        rev_b = max(0.0, calc_rev(period_b_from, period_b_to))

        diff = rev_b - rev_a
        is_new = False
        pct_change = None

        if rev_a == 0:
            if rev_b > 0:
                is_new = True
            else:
                pct_change = 0.0
        else:
            pct_change = round((diff / rev_a) * 100, 2)

        return RevenueComparisonOut(
            period_a_label=f"{period_a_from.strftime('%d %b')} - {period_a_to.strftime('%d %b %Y')}",
            period_a_revenue=round(rev_a, 2),
            period_b_label=f"{period_b_from.strftime('%d %b')} - {period_b_to.strftime('%d %b %Y')}",
            period_b_revenue=round(rev_b, 2),
            absolute_change=round(diff, 2),
            change_pct=pct_change,
            is_new=is_new
        )

    @staticmethod
    def get_inventory_turnover(
        db: Session,
        tenant_id: UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        group_by: str = "product"  # 'product' | 'category'
    ) -> List[InventoryTurnoverItem]:
        """Formula: COGS / Average Inventory Value, with units-basis fallback."""
        products = db.query(Product).filter(Product.tenant_id == tenant_id, Product.is_active.is_(True)).all()
        categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == tenant_id).all()}

        items: List[InventoryTurnoverItem] = []
        for p in products:
            # Calculate sales in window for this product
            sale_items = (
                db.query(SaleItem)
                .join(SaleTransaction, SaleItem.transaction_id == SaleTransaction.id)
                .filter(
                    SaleItem.tenant_id == tenant_id,
                    SaleItem.product_id == p.id
                )
                .all()
            )

            units_sold = sum(item.quantity for item in sale_items)
            cogs = sum((item.unit_cost_at_sale or float(p.cost_price or 0.0)) * item.quantity for item in sale_items)

            avg_units = max(1.0, float(p.stock_quantity) + (units_sold / 2.0))
            if p.cost_price is not None:
                basis = "cost"
                avg_inv_val = max(1.0, float(p.cost_price) * avg_units)
                turnover = round(cogs / avg_inv_val, 2)
            else:
                basis = "units"
                avg_inv_val = float(p.unit_price) * avg_units
                turnover = round(units_sold / avg_units, 2)

            items.append(
                InventoryTurnoverItem(
                    id=p.id,
                    name=p.name,
                    sku=p.sku,
                    category_name=categories.get(p.category_id, "General"),
                    cogs=round(cogs, 2),
                    average_inventory_value=round(avg_inv_val, 2),
                    turnover_ratio=turnover,
                    units_sold=units_sold,
                    average_units_on_hand=round(avg_units, 1),
                    basis=basis
                )
            )

        items.sort(key=lambda x: x.turnover_ratio or 0.0, reverse=True)
        return items

    @staticmethod
    def get_dead_stock(
        db: Session,
        tenant_id: UUID,
        days: int = 90
    ) -> List[DeadStockItem]:
        """Tri-state classification engine: NEVER_SOLD, NO_RECENT_SALES, INSUFFICIENT_HISTORY."""
        now = datetime.now(timezone.utc)
        threshold_dt = now - timedelta(days=days)

        products = (
            db.query(Product)
            .filter(Product.tenant_id == tenant_id, Product.is_active.is_(True), Product.stock_quantity > 0)
            .all()
        )
        categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == tenant_id).all()}

        dead_stock_list: List[DeadStockItem] = []

        for p in products:
            # Query most recent sale for this product
            latest_sale = (
                db.query(SaleItem.id, SaleTransaction.created_at)
                .join(SaleTransaction, SaleItem.transaction_id == SaleTransaction.id)
                .filter(SaleItem.tenant_id == tenant_id, SaleItem.product_id == p.id)
                .order_by(SaleTransaction.created_at.desc())
                .first()
            )

            p_created_at = p.created_at.replace(tzinfo=timezone.utc) if p.created_at.tzinfo is None else p.created_at
            product_age_days = (now - p_created_at).days

            if not latest_sale:
                if product_age_days > days:
                    classification = "NEVER_SOLD"
                else:
                    classification = "INSUFFICIENT_HISTORY"
                days_since_sale = None
                last_sale_dt = None
            else:
                last_sale_dt = latest_sale[1]
                last_dt_aware = last_sale_dt.replace(tzinfo=timezone.utc) if last_sale_dt.tzinfo is None else last_sale_dt
                days_since_sale = (now - last_dt_aware).days
                if days_since_sale > days:
                    classification = "NO_RECENT_SALES"
                else:
                    # Active stock; not dead
                    continue

            # Calculate capital locked up
            if p.cost_price is not None:
                capital = float(p.cost_price) * p.stock_quantity
                basis = "at_cost"
            else:
                capital = float(p.unit_price) * p.stock_quantity
                basis = "at_retail"

            dead_stock_list.append(
                DeadStockItem(
                    product_id=p.id,
                    name=p.name,
                    sku=p.sku,
                    category_name=categories.get(p.category_id, "General"),
                    classification=classification,
                    stock_quantity=p.stock_quantity,
                    unit_cost=float(p.cost_price) if p.cost_price is not None else None,
                    unit_price=float(p.unit_price),
                    capital_locked=round(capital, 2),
                    capital_basis=basis,
                    days_since_last_sale=days_since_sale,
                    last_sale_date=last_sale_dt
                )
            )

        dead_stock_list.sort(key=lambda x: x.capital_locked, reverse=True)
        return dead_stock_list

    @staticmethod
    def get_top_products(
        db: Session,
        tenant_id: UUID,
        limit: int = 10
    ) -> List[TopProductItem]:
        products = db.query(Product).filter(Product.tenant_id == tenant_id).all()
        categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == tenant_id).all()}

        total_tenant_rev = 0.0
        product_stats: Dict[UUID, Dict[str, Any]] = {}

        for p in products:
            items = db.query(SaleItem).filter(SaleItem.tenant_id == tenant_id, SaleItem.product_id == p.id).all()
            units = sum(i.quantity for i in items)
            rev = sum(float(i.line_total) for i in items)
            total_tenant_rev += rev

            cost_total = sum(float(i.unit_cost_at_sale or p.cost_price or 0.0) * i.quantity for i in items) if p.cost_price is not None else None
            margin = round(((rev - cost_total) / rev) * 100, 2) if (cost_total is not None and rev > 0) else None

            product_stats[p.id] = {
                "product": p,
                "units": units,
                "revenue": rev,
                "margin": margin
            }

        top_list = []
        for pid, d in product_stats.items():
            if d["units"] > 0:
                p = d["product"]
                share = round((d["revenue"] / total_tenant_rev) * 100, 2) if total_tenant_rev > 0 else 0.0
                top_list.append(
                    TopProductItem(
                        product_id=p.id,
                        name=p.name,
                        sku=p.sku,
                        category_name=categories.get(p.category_id, "General"),
                        units_sold=d["units"],
                        revenue=round(d["revenue"], 2),
                        revenue_share_pct=share,
                        gross_margin_pct=d["margin"]
                    )
                )

        top_list.sort(key=lambda x: x.revenue, reverse=True)
        return top_list[:limit]

    @staticmethod
    def get_category_performance(
        db: Session,
        tenant_id: UUID
    ) -> List[CategoryPerformanceItem]:
        categories = db.query(Category).filter(Category.tenant_id == tenant_id).all()
        cat_stats: List[CategoryPerformanceItem] = []
        total_rev = 0.0

        for cat in categories:
            items = (
                db.query(SaleItem)
                .join(Product, SaleItem.product_id == Product.id)
                .filter(Product.category_id == cat.id, SaleItem.tenant_id == tenant_id)
                .all()
            )
            units = sum(i.quantity for i in items)
            rev = sum(float(i.line_total) for i in items)
            total_rev += rev
            prod_count = db.query(Product).filter(Product.category_id == cat.id, Product.tenant_id == tenant_id).count()

            cat_stats.append(
                CategoryPerformanceItem(
                    category_id=cat.id,
                    name=cat.name,
                    units_sold=units,
                    revenue=round(rev, 2),
                    product_count=prod_count,
                    revenue_share_pct=0.0
                )
            )

        for c in cat_stats:
            c.revenue_share_pct = round((c.revenue / total_rev) * 100, 2) if total_rev > 0 else 0.0

        cat_stats.sort(key=lambda x: x.revenue, reverse=True)
        return cat_stats
