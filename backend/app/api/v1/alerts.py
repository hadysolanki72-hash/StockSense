"""StockSense Alert Center Router."""

from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.tenant import TenantContext, get_tenant_session, require_role
from app.schemas.alert import StockAlertOut, StockAlertSummaryOut
from app.services.alert_service import AlertService

router = APIRouter(tags=["Stock Alerts"])


@router.get("/alerts", response_model=List[StockAlertOut])
def get_alerts(
    status_filter: str = Query("open", pattern="^(open|resolved|all)$"),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Retrieve stock alerts filtered by state ('open', 'resolved', 'all')."""
    return AlertService.get_alerts(db, ctx.tenant_id, status_filter)


@router.get("/alerts/summary", response_model=StockAlertSummaryOut)
def get_alerts_summary(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Retrieve counts of open, low stock, and out-of-stock items for header bell badges."""
    return AlertService.get_summary(db, ctx.tenant_id)
