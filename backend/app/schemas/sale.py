"""StockSense Sales, Billing & Invoicing Schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class CartItemInput(BaseModel):
    product_id: UUID
    quantity: int = Field(gt=0, description="Quantity must be strictly positive")
    line_discount: float = Field(default=0.0, ge=0.0)


class SaleCreateRequest(BaseModel):
    items: List[CartItemInput] = Field(min_length=1)
    payment_method: str = Field(default="CASH")
    whole_bill_discount: float = Field(default=0.0, ge=0.0)
    customer_name: Optional[str] = None


class SaleItemOut(BaseModel):
    id: UUID
    product_id: UUID
    product_name_snapshot: str
    sku_snapshot: str
    quantity: int
    unit_price_at_sale: float
    unit_cost_at_sale: Optional[float] = None
    line_discount: float
    line_total: float

    model_config = {"from_attributes": True}


class SaleTransactionOut(BaseModel):
    id: UUID
    invoice_number: str
    cashier_id: UUID
    cashier_name: Optional[str] = None
    status: str
    kind: str
    original_transaction_id: Optional[UUID] = None
    subtotal: float
    discount_total: float
    tax_total: float
    total_amount: float
    payment_method: str
    tax_rate_snapshot: float
    tax_inclusive_snapshot: bool
    customer_name: Optional[str] = None
    created_at: datetime
    items: List[SaleItemOut] = []

    model_config = {"from_attributes": True}


class RefundLineInput(BaseModel):
    sale_item_id: UUID
    quantity: int = Field(gt=0)


class RefundRequest(BaseModel):
    lines: List[RefundLineInput] = Field(min_length=1)
    reason: str = Field(min_length=3, description="Required audit justification for refund")
    restock: bool = Field(default=True, description="Whether to restore stock quantity")


class InvoiceLineOut(BaseModel):
    name: str
    sku: str
    quantity: int
    unit_price: float
    discount: float
    line_total: float


class InvoiceOut(BaseModel):
    invoice_number: str
    date: datetime
    business_name: str
    business_address: Optional[str] = None
    business_phone: Optional[str] = None
    gstin_or_tax_id: Optional[str] = None
    cashier_name: str
    customer_name: Optional[str] = None
    items: List[InvoiceLineOut]
    subtotal: float
    discount_total: float
    tax_label: str
    tax_rate: float
    tax_total: float
    tax_inclusive: bool
    grand_total: float
    currency: str
    payment_method: str
    footer_note: str = "Payment is recorded only; StockSense does not process payments."
