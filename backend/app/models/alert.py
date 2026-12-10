"""StockSense Automated Stock Alert Model."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Index
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base


class StockAlert(Base):
    __tablename__ = "stock_alerts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_type = Column(String(50), nullable=False)
    stock_at_trigger = Column(Integer, nullable=False)
    triggered_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint("alert_type IN ('LOW_STOCK', 'OUT_OF_STOCK')", name="check_alert_type"),
        # Partial unique index: only one open/unresolved alert per product and alert type
        Index(
            "uq_unresolved_alert",
            "tenant_id", "product_id", "alert_type",
            unique=True,
            postgresql_where=resolved_at.is_(None)
        ),
    )

    product = relationship("Product", back_populates="alerts")
