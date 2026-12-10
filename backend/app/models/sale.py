"""StockSense Sales, Invoices & Line Items Models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base


class SaleTransaction(Base):
    __tablename__ = "sale_transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    invoice_number = Column(String(50), nullable=False)
    cashier_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    status = Column(String(50), nullable=False, default="COMPLETED")
    kind = Column(String(50), nullable=False, default="SALE")
    original_transaction_id = Column(
        UUID(as_uuid=True),
        ForeignKey("sale_transactions.id", ondelete="RESTRICT"),
        nullable=True
    )
    subtotal = Column(Numeric(12, 2), nullable=False)
    discount_total = Column(Numeric(12, 2), nullable=False, default=0.00)
    tax_total = Column(Numeric(12, 2), nullable=False, default=0.00)
    total_amount = Column(Numeric(12, 2), nullable=False)
    payment_method = Column(String(50), nullable=False)
    tax_rate_snapshot = Column(Numeric(5, 2), nullable=False)
    tax_inclusive_snapshot = Column(Boolean, nullable=False)
    idempotency_key = Column(String(255), nullable=False)
    customer_name = Column(String(255), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True
    )

    __table_args__ = (
        UniqueConstraint("tenant_id", "invoice_number", name="uq_sales_tenant_invoice"),
        UniqueConstraint("tenant_id", "idempotency_key", name="uq_sales_tenant_idempotency"),
        CheckConstraint("status IN ('COMPLETED', 'REFUNDED')", name="check_sale_status"),
        CheckConstraint("kind IN ('SALE', 'REFUND')", name="check_sale_kind"),
        CheckConstraint("payment_method IN ('CASH', 'CARD', 'UPI', 'OTHER')", name="check_sale_payment_method"),
        CheckConstraint("subtotal >= 0", name="check_sale_subtotal_non_negative"),
        CheckConstraint("discount_total >= 0", name="check_sale_discount_non_negative"),
        CheckConstraint("tax_total >= 0", name="check_sale_tax_non_negative"),
        CheckConstraint("total_amount >= 0", name="check_sale_total_non_negative"),
    )

    cashier = relationship("User")
    items = relationship("SaleItem", back_populates="transaction", cascade="all, delete-orphan")
    refunds = relationship("SaleTransaction", backref="original_transaction", remote_side=[id])


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("sale_transactions.id", ondelete="RESTRICT"), nullable=False, index=True)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True)
    product_name_snapshot = Column(String(255), nullable=False)
    sku_snapshot = Column(String(100), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price_at_sale = Column(Numeric(12, 2), nullable=False)
    unit_cost_at_sale = Column(Numeric(12, 2), nullable=True)
    line_discount = Column(Numeric(12, 2), nullable=False, default=0.00)
    line_total = Column(Numeric(12, 2), nullable=False)

    __table_args__ = (
        CheckConstraint("quantity > 0", name="check_sale_item_quantity_positive"),
        CheckConstraint("unit_price_at_sale >= 0", name="check_sale_item_price_non_negative"),
        CheckConstraint("unit_cost_at_sale IS NULL OR unit_cost_at_sale >= 0", name="check_sale_item_cost_non_negative"),
        CheckConstraint("line_discount >= 0", name="check_sale_item_discount_non_negative"),
        CheckConstraint("line_total >= 0", name="check_sale_item_total_non_negative"),
        # Verified mathematical consistency
        CheckConstraint(
            "line_total = (quantity * unit_price_at_sale) - line_discount",
            name="check_sale_item_math"
        ),
    )

    transaction = relationship("SaleTransaction", back_populates="items")
    product = relationship("Product")
