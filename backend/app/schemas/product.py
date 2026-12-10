"""StockSense Catalog, Inventory & Stock Schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator


# Categories
class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class CategoryUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class CategoryOut(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    product_count: Optional[int] = 0

    model_config = {"from_attributes": True}


# Suppliers
class SupplierCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class SupplierUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    is_active: Optional[bool] = None


class SupplierOut(BaseModel):
    id: UUID
    name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    is_active: bool
    created_at: datetime
    product_count: Optional[int] = 0

    model_config = {"from_attributes": True}


# Products
class ProductCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=100)
    barcode: Optional[str] = Field(default=None, max_length=100)
    name: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    category_id: UUID
    supplier_id: Optional[UUID] = None
    unit_price: float = Field(ge=0.0)
    cost_price: Optional[float] = Field(default=None, ge=0.0)
    stock_quantity: int = Field(default=0, ge=0)
    reorder_threshold: int = Field(default=10, ge=0)


class ProductUpdate(BaseModel):
    sku: Optional[str] = Field(default=None, min_length=1, max_length=100)
    barcode: Optional[str] = Field(default=None, max_length=100)
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = None
    category_id: Optional[UUID] = None
    supplier_id: Optional[UUID] = None
    unit_price: Optional[float] = Field(default=None, ge=0.0)
    cost_price: Optional[float] = Field(default=None, ge=0.0)
    reorder_threshold: Optional[int] = Field(default=None, ge=0)


class ProductOut(BaseModel):
    id: UUID
    sku: str
    barcode: Optional[str] = None
    name: str
    description: Optional[str] = None
    category_id: UUID
    category_name: Optional[str] = None
    supplier_id: Optional[UUID] = None
    supplier_name: Optional[str] = None
    unit_price: float
    cost_price: Optional[float] = None  # Shown only to OWNER
    stock_quantity: int
    reorder_threshold: int
    is_active: bool
    stock_status: str  # 'in_stock' | 'low_stock' | 'out_of_stock'
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProductCashierOut(BaseModel):
    """Cost-masked product projection for Cashier persona per decision D4."""
    id: UUID
    sku: str
    barcode: Optional[str] = None
    name: str
    description: Optional[str] = None
    category_id: UUID
    category_name: Optional[str] = None
    unit_price: float
    stock_quantity: int
    reorder_threshold: int
    is_active: bool
    stock_status: str

    model_config = {"from_attributes": True}


# Stock Adjustments & Valuation
class StockAdjustmentRequest(BaseModel):
    quantity_delta: int = Field(..., description="Positive to add, negative to deduct")
    reason: str = Field(min_length=3, description="Required audit justification for stock adjustments")

    @field_validator("quantity_delta")
    @classmethod
    def validate_non_zero_delta(cls, v: int) -> int:
        if v == 0:
            raise ValueError("quantity_delta cannot be zero")
        return v


class InventoryMovementOut(BaseModel):
    id: UUID
    product_id: UUID
    product_name: Optional[str] = None
    sku: Optional[str] = None
    movement_type: str
    quantity_delta: int
    quantity_after: int
    reason: Optional[str] = None
    created_by_name: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class InventoryValuationOut(BaseModel):
    total_products_count: int
    total_units_on_hand: int
    valuation_at_cost: Optional[float]
    valuation_at_retail: float
    products_with_cost_data: int
    products_lacking_cost_data: int
