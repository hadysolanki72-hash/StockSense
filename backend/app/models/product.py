"""StockSense Product & Inventory Movement Models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base


class Product(Base):
    __tablename__ = "products"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    sku = Column(String(100), nullable=False)
    barcode = Column(String(100), nullable=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    category_id = Column(UUID(as_uuid=True), nullable=False)
    supplier_id = Column(UUID(as_uuid=True), nullable=True)
    unit_price = Column(Numeric(12, 2), nullable=False, default=0.00)
    cost_price = Column(Numeric(12, 2), nullable=True)
    stock_quantity = Column(Integer, nullable=False, default=0)
    reorder_threshold = Column(Integer, nullable=False, default=10)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        UniqueConstraint("tenant_id", "id", name="uq_products_tenant_id"),
        UniqueConstraint("tenant_id", "sku", name="uq_products_tenant_sku"),
        # Composite foreign keys enforce that categories/suppliers belong to the identical tenant
        ForeignKeyConstraint(
            ["tenant_id", "category_id"],
            ["categories.tenant_id", "categories.id"],
            ondelete="RESTRICT",
            name="fk_products_category_tenant"
        ),
        ForeignKeyConstraint(
            ["tenant_id", "supplier_id"],
            ["suppliers.tenant_id", "suppliers.id"],
            ondelete="SET NULL",
            name="fk_products_supplier_tenant"
        ),
        CheckConstraint("unit_price >= 0", name="check_product_unit_price"),
        CheckConstraint("cost_price IS NULL OR cost_price >= 0", name="check_product_cost_price"),
        CheckConstraint("stock_quantity >= 0", name="check_product_stock_quantity"),
        CheckConstraint("reorder_threshold >= 0", name="check_product_reorder_threshold"),
    )

    category = relationship(
        "Category",
        back_populates="products",
        primaryjoin="and_(Product.category_id==Category.id, Product.tenant_id==Category.tenant_id)",
        overlaps="products,category,supplier"
    )
    supplier = relationship(
        "Supplier",
        back_populates="products",
        primaryjoin="and_(Product.supplier_id==Supplier.id, Product.tenant_id==Supplier.tenant_id)",
        overlaps="products,category,supplier"
    )
    movements = relationship("InventoryMovement", back_populates="product", cascade="all, delete-orphan")
    alerts = relationship("StockAlert", back_populates="product", cascade="all, delete-orphan")


class InventoryMovement(Base):
    __tablename__ = "inventory_movements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    product_id = Column(UUID(as_uuid=True), ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True)
    movement_type = Column(String(50), nullable=False)
    quantity_delta = Column(Integer, nullable=False)
    quantity_after = Column(Integer, nullable=False)
    reason = Column(Text, nullable=True)
    reference_type = Column(String(50), nullable=True)
    reference_id = Column(UUID(as_uuid=True), nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True
    )

    __table_args__ = (
        CheckConstraint(
            "movement_type IN ('SALE', 'ADJUSTMENT', 'RESTOCK', 'REFUND', 'INITIAL')",
            name="check_movement_type"
        ),
        CheckConstraint("quantity_delta != 0", name="check_movement_delta_nonzero"),
        CheckConstraint("quantity_after >= 0", name="check_movement_quantity_after"),
    )

    product = relationship("Product", back_populates="movements")
