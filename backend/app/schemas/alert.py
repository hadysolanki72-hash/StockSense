"""StockSense Stock Alert Schemas."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, model_validator


class StockAlertOut(BaseModel):
    id: UUID
    product_id: UUID
    product_name: str
    sku: str
    alert_type: str  # 'LOW_STOCK' | 'OUT_OF_STOCK'
    stock_at_trigger: int
    current_stock: int
    reorder_threshold: int
    triggered_at: datetime
    created_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

    @model_validator(mode="before")
    @classmethod
    def set_created_at(cls, data):
        if hasattr(data, "triggered_at") and getattr(data, "triggered_at", None):
            setattr(data, "created_at", getattr(data, "triggered_at"))
        elif isinstance(data, dict) and "triggered_at" in data:
            data.setdefault("created_at", data["triggered_at"])
        return data


class StockAlertSummaryOut(BaseModel):
    open_alerts_count: int
    low_stock_count: int
    out_of_stock_count: int
