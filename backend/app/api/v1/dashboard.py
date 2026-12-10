"""StockSense Executive Dashboard Router."""

from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.tenant import TenantContext, get_tenant_session, require_role
from app.schemas.analytics import DashboardSummaryOut, RecentActivityItem
from app.services.analytics_service import AnalyticsService

router = APIRouter(tags=["Executive Dashboard"])


@router.get("/dashboard/summary", response_model=DashboardSummaryOut)
def get_dashboard_summary(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Retrieve real-time executive KPIs calculated directly from database aggregates."""
    return AnalyticsService.get_dashboard_summary(db, ctx.tenant_id)


@router.get("/dashboard/recent-activity", response_model=List[RecentActivityItem])
def get_recent_activity(
    limit: int = Query(15, ge=1, le=50),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Retrieve an integrated feed of recent sales transactions and administrative changes."""
    return AnalyticsService.get_recent_activity(db, ctx.tenant_id, limit)
