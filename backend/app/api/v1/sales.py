"""StockSense Point of Sale, Checkout & Invoicing Router."""

from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Header, Query, Response, status
from sqlalchemy.orm import Session
from app.core.exceptions import ConflictException, NotFoundException, UnauthorizedException
from app.core.tenant import TenantContext, get_tenant_context, get_tenant_session, require_role
from app.models.sale import SaleItem, SaleTransaction
from app.models.user import User
from app.schemas.pagination import PaginatedResponse
from app.schemas.sale import (
    InvoiceOut,
    RefundRequest,
    SaleCreateRequest,
    SaleItemOut,
    SaleTransactionOut
)
from app.services.report_service import ReportService
from app.services.sales_service import SalesService

router = APIRouter(tags=["Sales & Billing"])


def _to_sale_out(sale: SaleTransaction, cashier_name: Optional[str] = None) -> SaleTransactionOut:
    items = [
        SaleItemOut(
            id=item.id,
            product_id=item.product_id,
            product_name_snapshot=item.product_name_snapshot,
            sku_snapshot=item.sku_snapshot,
            quantity=item.quantity,
            unit_price_at_sale=float(item.unit_price_at_sale),
            unit_cost_at_sale=float(item.unit_cost_at_sale) if item.unit_cost_at_sale is not None else None,
            line_discount=float(item.line_discount),
            line_total=float(item.line_total)
        )
        for item in sale.items
    ]
    return SaleTransactionOut(
        id=sale.id,
        invoice_number=sale.invoice_number,
        cashier_id=sale.cashier_id,
        cashier_name=cashier_name,
        status=sale.status,
        kind=sale.kind,
        original_transaction_id=sale.original_transaction_id,
        subtotal=float(sale.subtotal),
        discount_total=float(sale.discount_total),
        tax_total=float(sale.tax_total),
        total_amount=float(sale.total_amount),
        payment_method=sale.payment_method,
        tax_rate_snapshot=float(sale.tax_rate_snapshot),
        tax_inclusive_snapshot=sale.tax_inclusive_snapshot,
        customer_name=sale.customer_name,
        created_at=sale.created_at,
        items=items
    )


@router.post("/sales", response_model=SaleTransactionOut, status_code=status.HTTP_201_CREATED)
def create_sale(
    data: SaleCreateRequest,
    idempotency_key: Optional[str] = Header(None, alias="Idempotency-Key"),
    ctx: TenantContext = Depends(require_role(["OWNER", "CASHIER"])),
    db: Session = Depends(get_tenant_session)
):
    """Atomic sales checkout with inventory reservation and gapless invoice generation."""
    if not idempotency_key or not idempotency_key.strip():
        raise ConflictException("Missing required 'Idempotency-Key' request header")

    sale = SalesService.process_sale(
        db=db,
        tenant_id=ctx.tenant_id,
        cashier_id=ctx.user_id,
        idempotency_key=idempotency_key.strip(),
        data=data
    )
    return _to_sale_out(sale, cashier_name=ctx.user.full_name)


@router.get("/sales", response_model=PaginatedResponse[SaleTransactionOut])
def list_sales(
    invoice_number: Optional[str] = Query(None),
    kind: Optional[str] = Query(None, pattern="^(SALE|REFUND)$"),
    payment_method: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    """List sales transactions.

    Per Decision D5:
    - OWNER sees all business transactions
    - CASHIER sees only the transactions they personally processed
    """
    query = (
        db.query(SaleTransaction, User.full_name)
        .join(User, SaleTransaction.cashier_id == User.id)
        .filter(SaleTransaction.tenant_id == ctx.tenant_id)
    )

    if ctx.role == "CASHIER":
        query = query.filter(SaleTransaction.cashier_id == ctx.user_id)

    if invoice_number:
        query = query.filter(SaleTransaction.invoice_number.ilike(f"%{invoice_number.strip()}%"))

    if kind:
        query = query.filter(SaleTransaction.kind == kind.upper())

    if payment_method:
        query = query.filter(SaleTransaction.payment_method == payment_method.upper())

    total = query.count()
    results = (
        query.order_by(SaleTransaction.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [_to_sale_out(sale, cashier_name) for sale, cashier_name in results]
    return PaginatedResponse[SaleTransactionOut](
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )


@router.get("/sales/{sale_id}", response_model=SaleTransactionOut)
def get_sale(
    sale_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    query = (
        db.query(SaleTransaction, User.full_name)
        .join(User, SaleTransaction.cashier_id == User.id)
        .filter(SaleTransaction.tenant_id == ctx.tenant_id, SaleTransaction.id == sale_id)
    )
    if ctx.role == "CASHIER":
        # Cashier can only view own transactions
        query = query.filter(SaleTransaction.cashier_id == ctx.user_id)

    row = query.first()
    if not row:
        raise NotFoundException("Sale transaction not found")

    sale, cashier_name = row
    return _to_sale_out(sale, cashier_name)


@router.get("/sales/{sale_id}/invoice", response_model=InvoiceOut)
def get_invoice_json(
    sale_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    # Verify cashier scoping
    if ctx.role == "CASHIER":
        owns = db.query(SaleTransaction).filter(
            SaleTransaction.tenant_id == ctx.tenant_id,
            SaleTransaction.id == sale_id,
            SaleTransaction.cashier_id == ctx.user_id
        ).first()
        if not owns:
            raise NotFoundException("Invoice not found")

    return SalesService.get_invoice_data(db, ctx.tenant_id, sale_id)


@router.get("/sales/{sale_id}/invoice.pdf")
def get_invoice_pdf(
    sale_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    sale = db.query(SaleTransaction).filter(
        SaleTransaction.tenant_id == ctx.tenant_id,
        SaleTransaction.id == sale_id
    ).first()
    if not sale:
        raise NotFoundException("Invoice not found")

    if ctx.role == "CASHIER" and sale.cashier_id != ctx.user_id:
        raise NotFoundException("Invoice not found")

    pdf_bytes = ReportService.generate_invoice_pdf(db, ctx.tenant_id, sale_id)
    clean_inv = str(sale.invoice_number or sale_id).replace(" ", "_")
    filename = f"Invoice_{clean_inv}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Type": "application/pdf",
            "Content-Disposition": f'attachment; filename="{filename}"; filename*=UTF-8\'\'{filename}',
            "Access-Control-Expose-Headers": "Content-Disposition, Content-Type"
        }
    )


@router.post("/sales/{sale_id}/refund", response_model=SaleTransactionOut, status_code=status.HTTP_201_CREATED)
def refund_sale(
    sale_id: UUID,
    data: RefundRequest,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Issue a GAAP/IFRS compliant refund credit note (Section 7.4)."""
    refund_txn = SalesService.process_refund(
        db=db,
        tenant_id=ctx.tenant_id,
        owner_id=ctx.user_id,
        sale_id=sale_id,
        data=data
    )
    return _to_sale_out(refund_txn, cashier_name=ctx.user.full_name)
