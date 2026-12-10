"""StockSense Tenant Settings & Cashier Management Schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field


class TenantSettingsOut(BaseModel):
    tenant_id: UUID
    currency: str
    timezone: str
    tax_label: str
    tax_rate: float
    tax_inclusive: bool
    invoice_prefix: str
    address: Optional[str] = None
    phone: Optional[str] = None
    gstin_or_tax_id: Optional[str] = None
    low_stock_default_threshold: int
    dead_stock_days: int

    model_config = {"from_attributes": True}


class TenantSettingsUpdate(BaseModel):
    currency: Optional[str] = Field(default=None, max_length=10)
    timezone: Optional[str] = Field(default=None, max_length=50)
    tax_label: Optional[str] = Field(default=None, max_length=50)
    tax_rate: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    tax_inclusive: Optional[bool] = None
    invoice_prefix: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = None
    phone: Optional[str] = None
    gstin_or_tax_id: Optional[str] = None
    low_stock_default_threshold: Optional[int] = Field(default=None, ge=0)
    dead_stock_days: Optional[int] = Field(default=None, ge=1)


class CashierCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=255)


class CashierOut(BaseModel):
    member_id: UUID
    user_id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime


class CashierUpdate(BaseModel):
    is_active: Optional[bool] = None
    full_name: Optional[str] = None


class CashierInviteOut(BaseModel):
    invitation_id: UUID
    email: str
    invitation_link: str
    expires_at: datetime
