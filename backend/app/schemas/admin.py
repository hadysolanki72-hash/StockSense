"""StockSense Platform Admin Schemas (Comprehensive Multi-Tenant Oversight)."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class PlatformHealthOut(BaseModel):
    status: str
    database_connected: bool
    version: str = "1.0.0"
    total_tenants: int
    active_tenants: int
    total_users: int
    total_platform_revenue: float = 0.0
    total_platform_transactions: int = 0
    total_platform_products: int = 0


class AdminTenantOut(BaseModel):
    id: UUID
    business_name: str
    plan_tier: str
    status: str
    created_at: datetime
    users_count: int
    products_count: int
    sales_count: int
    total_revenue: float = 0.0
    net_revenue: float = 0.0
    total_refunds: float = 0.0
    average_order_value: float = 0.0
    currency: str = "INR"
    low_stock_count: int = 0


class AdminTenantStatusUpdate(BaseModel):
    status: str = Field(pattern="^(active|suspended)$")
    reason: Optional[str] = None


class AdminMemberSummary(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool


class AdminTopProductSummary(BaseModel):
    name: str
    sku: str
    units_sold: int
    revenue: float


class AdminSaleSummary(BaseModel):
    id: UUID
    invoice_number: str
    created_at: datetime
    total_amount: float
    status: str
    payment_method: str
    customer_name: Optional[str] = None


class AdminTenantDetailOut(BaseModel):
    id: UUID
    business_name: str
    plan_tier: str
    status: str
    created_at: datetime
    currency: str = "INR"
    tax_label: str = "GST"
    tax_rate: float = 0.0
    invoice_prefix: str = "INV-"
    address: Optional[str] = None
    phone: Optional[str] = None
    gstin_or_tax_id: Optional[str] = None
    total_revenue: float = 0.0
    net_revenue: float = 0.0
    total_refunds: float = 0.0
    total_transactions: int = 0
    average_order_value: float = 0.0
    products_count: int = 0
    users_count: int = 0
    members: List[AdminMemberSummary] = []
    top_products: List[AdminTopProductSummary] = []
    recent_sales: List[AdminSaleSummary] = []
