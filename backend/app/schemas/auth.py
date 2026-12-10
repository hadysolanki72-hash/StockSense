"""StockSense Authentication & Onboarding Schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6)


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8)
    full_name: str = Field(min_length=2, max_length=255)


class UserOut(BaseModel):
    id: UUID
    clerk_user_id: str
    email: str
    full_name: str
    is_active: Optional[bool] = True
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TenantSettingsSummary(BaseModel):
    currency: str
    tax_label: str
    tax_rate: float
    tax_inclusive: bool
    invoice_prefix: str

    model_config = {"from_attributes": True}


class TenantSummary(BaseModel):
    id: UUID
    business_name: str
    plan_tier: str
    status: str

    model_config = {"from_attributes": True}


class TenantContextOut(BaseModel):
    tenant_id: UUID
    tenant_name: str
    plan_tier: str
    role: str

    model_config = {"from_attributes": True}


class MeResponse(BaseModel):
    user: UserOut
    tenant: Optional[TenantSummary] = None
    role: Optional[str] = None
    settings: Optional[TenantSettingsSummary] = None
    active_tenant: Optional[TenantContextOut] = None
    available_tenants: List[TenantContextOut] = []
    is_platform_admin: bool = False


class OnboardingBusinessRequest(BaseModel):
    business_name: str = Field(min_length=2, max_length=255)
    currency: str = Field(default="INR", max_length=10)
    tax_label: str = Field(default="GST", max_length=50)
    tax_rate: float = Field(default=0.0, ge=0.0, le=100.0)
    tax_inclusive: bool = Field(default=False)
    address: Optional[str] = None
    phone: Optional[str] = None
    gstin_or_tax_id: Optional[str] = None


class AcceptInvitationRequest(BaseModel):
    token: str = Field(min_length=10)
