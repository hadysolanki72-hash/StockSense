"""StockSense Regulatory Reports & Data Export Router."""

from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.core.tenant import TenantContext, get_tenant_session, require_role
from app.services.report_service import ReportService

router = APIRouter(tags=["Reports & Exports"])


@router.get("/reports/inventory.csv")
def export_inventory_csv(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Memory-safe streaming CSV inventory export with formula-injection sanitization."""
    generator = ReportService.stream_inventory_csv(db, ctx.tenant_id)
    return StreamingResponse(
        generator,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=inventory_catalog.csv"}
    )


@router.get("/reports/inventory.pdf")
def export_inventory_pdf(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Server-side formatted PDF inventory valuation report."""
    pdf_bytes = ReportService.generate_inventory_pdf(db, ctx.tenant_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "inline; filename=inventory_valuation_report.pdf"}
    )


@router.get("/reports/sales.csv")
def export_sales_csv(
    from_date: Optional[datetime] = Query(None),
    to_date: Optional[datetime] = Query(None),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Streaming sales history export with formula-injection sanitization."""
    generator = ReportService.stream_sales_csv(db, ctx.tenant_id, from_date, to_date)
    return StreamingResponse(
        generator,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=sales_ledger.csv"}
    )
