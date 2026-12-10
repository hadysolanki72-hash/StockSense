"""StockSense Forensic Audit Log Schemas."""

from datetime import datetime
from typing import Any, Dict, Optional
from uuid import UUID
from pydantic import BaseModel


class AuditLogOut(BaseModel):
    id: UUID
    user_id: UUID
    user_name: Optional[str] = None
    action: str
    entity_type: str
    entity_id: UUID
    changes: Dict[str, Any]
    ip_address: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
