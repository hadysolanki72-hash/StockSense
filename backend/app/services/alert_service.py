"""StockSense Automated Low-Stock Alert Engine."""

from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID
from sqlalchemy.orm import Session
from app.models.alert import StockAlert
from app.models.product import Product
from app.schemas.alert import StockAlertOut, StockAlertSummaryOut


class AlertService:
    @staticmethod
    def evaluate_stock_level(
        db: Session,
        tenant_id: UUID,
        product_id: UUID,
        current_stock: int,
        reorder_threshold: int
    ) -> Optional[StockAlert]:
        """Evaluates inventory levels and automatically triggers or resolves stock alerts.

        Rules:
        - stock == 0: OUT_OF_STOCK alert
        - 1 <= stock <= reorder_threshold: LOW_STOCK alert
        - stock > reorder_threshold: Resolves any existing open alert
        """
        now = datetime.now(timezone.utc)

        # Fetch any currently unresolved alerts for this product
        open_alert = (
            db.query(StockAlert)
            .filter(
                StockAlert.tenant_id == tenant_id,
                StockAlert.product_id == product_id,
                StockAlert.resolved_at.is_(None)
            )
            .first()
        )

        if current_stock > reorder_threshold:
            # Stock is healthy; resolve any open alert
            if open_alert:
                open_alert.resolved_at = now
            return None

        target_alert_type = "OUT_OF_STOCK" if current_stock <= 0 else "LOW_STOCK"

        if open_alert:
            if open_alert.alert_type == target_alert_type:
                # Alert already open and matching; do not duplicate
                return open_alert
            else:
                # State transition (e.g., LOW_STOCK -> OUT_OF_STOCK)
                open_alert.resolved_at = now

        # Create new open alert
        new_alert = StockAlert(
            tenant_id=tenant_id,
            product_id=product_id,
            alert_type=target_alert_type,
            stock_at_trigger=current_stock,
            triggered_at=now
        )
        db.add(new_alert)
        return new_alert

    @staticmethod
    def get_alerts(
        db: Session,
        tenant_id: UUID,
        status_filter: str = "open"  # 'open' | 'resolved' | 'all'
    ) -> List[StockAlertOut]:
        query = (
            db.query(StockAlert, Product)
            .join(Product, StockAlert.product_id == Product.id)
            .filter(StockAlert.tenant_id == tenant_id)
        )

        if status_filter == "open":
            query = query.filter(StockAlert.resolved_at.is_(None))
        elif status_filter == "resolved":
            query = query.filter(StockAlert.resolved_at.is_not(None))

        results = query.order_by(StockAlert.triggered_at.desc()).all()
        alerts_out = []
        for alert, product in results:
            alerts_out.append(
                StockAlertOut(
                    id=alert.id,
                    product_id=alert.product_id,
                    product_name=product.name,
                    sku=product.sku,
                    alert_type=alert.alert_type,
                    stock_at_trigger=alert.stock_at_trigger,
                    current_stock=product.stock_quantity,
                    reorder_threshold=product.reorder_threshold,
                    triggered_at=alert.triggered_at,
                    resolved_at=alert.resolved_at
                )
            )
        return alerts_out

    @staticmethod
    def get_summary(db: Session, tenant_id: UUID) -> StockAlertSummaryOut:
        open_alerts = (
            db.query(StockAlert.alert_type)
            .filter(StockAlert.tenant_id == tenant_id, StockAlert.resolved_at.is_(None))
            .all()
        )
        low_count = sum(1 for a in open_alerts if a[0] == "LOW_STOCK")
        out_count = sum(1 for a in open_alerts if a[0] == "OUT_OF_STOCK")
        return StockAlertSummaryOut(
            open_alerts_count=len(open_alerts),
            low_stock_count=low_count,
            out_of_stock_count=out_count
        )
