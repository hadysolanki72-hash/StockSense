"""StockSense Category Model."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    String,
    UniqueConstraint,
    func
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base


class Category(Base):
    __tablename__ = "categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        UniqueConstraint("tenant_id", "id", name="uq_categories_tenant_id"),
        UniqueConstraint("tenant_id", "name", name="uq_categories_tenant_name"),
    )

    products = relationship(
        "Product",
        back_populates="category",
        primaryjoin="and_(Category.id==foreign(Product.category_id), Category.tenant_id==foreign(Product.tenant_id))",
        overlaps="products,category,supplier"
    )
