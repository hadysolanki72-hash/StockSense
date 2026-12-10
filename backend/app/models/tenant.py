"""StockSense Tenant & Membership Models."""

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
    Text,
    UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.base import Base


class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    business_name = Column(String(255), nullable=False)
    plan_tier = Column(String(50), nullable=False, default="free")
    status = Column(String(50), nullable=False, default="active")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        CheckConstraint("status IN ('active', 'suspended')", name="check_tenant_status"),
    )

    # Relationships
    members = relationship("TenantMember", back_populates="tenant", cascade="all, delete-orphan")
    settings = relationship("TenantSettings", back_populates="tenant", uselist=False, cascade="all, delete-orphan")
    invoice_counter = relationship("InvoiceCounter", back_populates="tenant", uselist=False, cascade="all, delete-orphan")


class TenantMember(Base):
    __tablename__ = "tenant_members"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    role = Column(String(50), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        CheckConstraint("role IN ('OWNER', 'CASHIER')", name="check_member_role"),
        UniqueConstraint("tenant_id", "user_id", name="uq_tenant_member"),
        UniqueConstraint("user_id", name="uq_user_single_tenant_v1"),  # D8 / v1 single tenant per user
    )

    tenant = relationship("Tenant", back_populates="members")
    user = relationship("User", back_populates="memberships")


class TenantInvitation(Base):
    __tablename__ = "tenant_invitations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    email = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default="CASHIER")
    token_hash = Column(String(255), unique=True, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        CheckConstraint("role = 'CASHIER'", name="check_invitation_role"),
    )


class TenantSettings(Base):
    __tablename__ = "tenant_settings"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True)
    currency = Column(String(10), nullable=False, default="INR")
    timezone = Column(String(50), nullable=False, default="Asia/Kolkata")
    tax_label = Column(String(50), nullable=False, default="GST")
    tax_rate = Column(Numeric(5, 2), nullable=False, default=0.00)
    tax_inclusive = Column(Boolean, nullable=False, default=False)
    invoice_prefix = Column(String(20), nullable=False, default="INV-")
    address = Column(Text, nullable=True)
    phone = Column(String(50), nullable=True)
    gstin_or_tax_id = Column(String(50), nullable=True)
    low_stock_default_threshold = Column(Integer, nullable=False, default=10)
    dead_stock_days = Column(Integer, nullable=False, default=90)

    __table_args__ = (
        CheckConstraint("tax_rate >= 0", name="check_tax_rate_non_negative"),
        CheckConstraint("low_stock_default_threshold >= 0", name="check_low_stock_threshold"),
        CheckConstraint("dead_stock_days >= 1", name="check_dead_stock_days"),
    )

    tenant = relationship("Tenant", back_populates="settings")


class InvoiceCounter(Base):
    __tablename__ = "invoice_counters"

    tenant_id = Column(UUID(as_uuid=True), ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True)
    next_number = Column(Integer, nullable=False, default=1)

    tenant = relationship("Tenant", back_populates="invoice_counter")
