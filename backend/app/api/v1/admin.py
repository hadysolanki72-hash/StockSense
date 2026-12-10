"""StockSense Platform Administration Router (Comprehensive Multi-Tenant Analytics)."""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends
from sqlalchemy import desc, func
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.exceptions import ForbiddenException, NotFoundException
from app.core.tenant import Principal, get_current_principal
from app.db.session import check_db_ready, get_db
from app.models.category import Category
from app.models.product import Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.tenant import Tenant, TenantMember, TenantSettings
from app.models.user import User
from app.schemas.admin import (
    AdminMemberSummary,
    AdminSaleSummary,
    AdminTenantDetailOut,
    AdminTenantOut,
    AdminTenantStatusUpdate,
    AdminTopProductSummary,
    PlatformHealthOut,
)

router = APIRouter(tags=["Platform Administration"])


def require_platform_admin(principal: Principal = Depends(get_current_principal)) -> Principal:
    """Authorize platform administrative identities configured in environment allowlist."""
    user = principal.user
    if user.email not in settings.PLATFORM_ADMIN_IDENTITIES and user.clerk_user_id not in settings.PLATFORM_ADMIN_IDENTITIES:
        raise ForbiddenException("Action strictly restricted to authorized Platform Administrators.")
    return principal


@router.get("/admin/platform-health", response_model=PlatformHealthOut)
def get_platform_health(
    admin: Principal = Depends(require_platform_admin),
    db: Session = Depends(get_db)
):
    """Aggregate platform health & global business volume metrics."""
    db_ok = check_db_ready(db)
    total_tenants = db.query(Tenant).count()
    active_tenants = db.query(Tenant).filter(Tenant.status == "active").count()
    total_users = db.query(User).count()

    # Aggregate global business volume
    tot_rev = db.query(
        func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)
    ).filter(
        SaleTransaction.kind == "SALE",
        SaleTransaction.status == "COMPLETED"
    ).scalar() or 0.0

    tot_txns = db.query(func.count(SaleTransaction.id)).scalar() or 0
    tot_prods = db.query(func.count(Product.id)).scalar() or 0

    return PlatformHealthOut(
        status="healthy" if db_ok else "degraded",
        database_connected=db_ok,
        version="1.0.0",
        total_tenants=total_tenants,
        active_tenants=active_tenants,
        total_users=total_users,
        total_platform_revenue=round(float(tot_rev), 2),
        total_platform_transactions=tot_txns,
        total_platform_products=tot_prods,
    )


@router.get("/admin/tenants", response_model=List[AdminTenantOut])
def list_admin_tenants(
    admin: Principal = Depends(require_platform_admin),
    db: Session = Depends(get_db)
):
    """List business tenants with aggregate counts and sales figures."""
    tenants = db.query(Tenant).order_by(Tenant.created_at.desc()).all()
    results = []

    for t in tenants:
        u_count = db.query(TenantMember).filter(TenantMember.tenant_id == t.id).count()
        p_count = db.query(func.count(Product.id)).filter(Product.tenant_id == t.id).scalar() or 0
        s_count = db.query(func.count(SaleTransaction.id)).filter(
            SaleTransaction.tenant_id == t.id,
            SaleTransaction.kind == "SALE"
        ).scalar() or 0

        tot_rev = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
            SaleTransaction.tenant_id == t.id,
            SaleTransaction.kind == "SALE",
            SaleTransaction.status == "COMPLETED"
        ).scalar() or 0.0

        tot_ref = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
            SaleTransaction.tenant_id == t.id,
            SaleTransaction.kind == "REFUND"
        ).scalar() or 0.0

        net_rev = float(tot_rev) - float(tot_ref)
        aov = round(float(tot_rev) / s_count, 2) if s_count > 0 else 0.0

        low_stock = db.query(func.count(Product.id)).filter(
            Product.tenant_id == t.id,
            Product.stock_quantity <= Product.reorder_threshold
        ).scalar() or 0

        t_settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == t.id).first()
        currency = t_settings.currency if t_settings else "INR"

        results.append(
            AdminTenantOut(
                id=t.id,
                business_name=t.business_name,
                plan_tier=t.plan_tier,
                status=t.status,
                created_at=t.created_at,
                users_count=u_count,
                products_count=p_count,
                sales_count=s_count,
                total_revenue=round(float(tot_rev), 2),
                net_revenue=round(net_rev, 2),
                total_refunds=round(float(tot_ref), 2),
                average_order_value=aov,
                currency=currency,
                low_stock_count=low_stock
            )
        )
    return results


@router.get("/admin/tenants/{tenant_id}/details", response_model=AdminTenantDetailOut)
def get_tenant_details(
    tenant_id: UUID,
    admin: Principal = Depends(require_platform_admin),
    db: Session = Depends(get_db)
):
    """Retrieve detailed business audit metrics, recent sales, and top products."""
    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    if not tenant:
        raise NotFoundException("Business tenant not found")

    t_settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant.id).first()
    currency = t_settings.currency if t_settings else "INR"
    tax_label = t_settings.tax_label if t_settings else "GST"
    tax_rate = float(t_settings.tax_rate) if t_settings and t_settings.tax_rate else 0.0
    invoice_prefix = t_settings.invoice_prefix if t_settings else "INV-"

    u_count = db.query(TenantMember).filter(TenantMember.tenant_id == tenant.id).count()
    p_count = db.query(func.count(Product.id)).filter(Product.tenant_id == tenant.id).scalar() or 0
    s_count = db.query(func.count(SaleTransaction.id)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "SALE"
    ).scalar() or 0

    tot_rev = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "SALE",
        SaleTransaction.status == "COMPLETED"
    ).scalar() or 0.0

    tot_ref = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "REFUND"
    ).scalar() or 0.0

    net_rev = float(tot_rev) - float(tot_ref)
    aov = round(float(tot_rev) / s_count, 2) if s_count > 0 else 0.0

    # Members
    members_raw = db.query(TenantMember, User).join(User, TenantMember.user_id == User.id).filter(
        TenantMember.tenant_id == tenant.id
    ).all()
    members_list = [
        AdminMemberSummary(
            id=m.id,
            email=u.email,
            full_name=u.full_name,
            role=m.role,
            is_active=m.is_active
        )
        for m, u in members_raw
    ]

    # Top 5 products by revenue
    top_items = db.query(
        SaleItem.product_name_snapshot,
        SaleItem.sku_snapshot,
        func.sum(SaleItem.quantity).label("units"),
        func.sum(SaleItem.line_total).label("rev")
    ).filter(
        SaleItem.tenant_id == tenant.id
    ).group_by(
        SaleItem.product_name_snapshot,
        SaleItem.sku_snapshot
    ).order_by(desc("rev")).limit(5).all()

    top_products_list = [
        AdminTopProductSummary(
            name=item[0],
            sku=item[1],
            units_sold=int(item[2]),
            revenue=round(float(item[3]), 2)
        )
        for item in top_items
    ]

    # Recent 10 sales transactions
    recent_txns = db.query(SaleTransaction).filter(
        SaleTransaction.tenant_id == tenant.id
    ).order_by(SaleTransaction.created_at.desc()).limit(10).all()

    recent_sales_list = [
        AdminSaleSummary(
            id=s.id,
            invoice_number=s.invoice_number,
            created_at=s.created_at,
            total_amount=round(float(s.total_amount), 2),
            status=s.status,
            payment_method=s.payment_method,
            customer_name=s.customer_name
        )
        for s in recent_txns
    ]

    return AdminTenantDetailOut(
        id=tenant.id,
        business_name=tenant.business_name,
        plan_tier=tenant.plan_tier,
        status=tenant.status,
        created_at=tenant.created_at,
        currency=currency,
        tax_label=tax_label,
        tax_rate=tax_rate,
        invoice_prefix=invoice_prefix,
        address=t_settings.address if t_settings else None,
        phone=t_settings.phone if t_settings else None,
        gstin_or_tax_id=t_settings.gstin_or_tax_id if t_settings else None,
        total_revenue=round(float(tot_rev), 2),
        net_revenue=round(net_rev, 2),
        total_refunds=round(float(tot_ref), 2),
        total_transactions=s_count,
        average_order_value=aov,
        products_count=p_count,
        users_count=u_count,
        members=members_list,
        top_products=top_products_list,
        recent_sales=recent_sales_list
    )


@router.patch("/admin/tenants/{tenant_id}/status", response_model=AdminTenantOut)
def update_tenant_status(
    tenant_id: UUID,
    data: AdminTenantStatusUpdate,
    admin: Principal = Depends(require_platform_admin),
    db: Session = Depends(get_db)
):
    tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
    if not tenant:
        raise NotFoundException("Business tenant not found")

    tenant.status = data.status
    db.commit()
    db.refresh(tenant)

    u_count = db.query(TenantMember).filter(TenantMember.tenant_id == tenant.id).count()
    p_count = db.query(func.count(Product.id)).filter(Product.tenant_id == tenant.id).scalar() or 0
    s_count = db.query(func.count(SaleTransaction.id)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "SALE"
    ).scalar() or 0

    tot_rev = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "SALE",
        SaleTransaction.status == "COMPLETED"
    ).scalar() or 0.0

    tot_ref = db.query(func.coalesce(func.sum(SaleTransaction.total_amount), 0.0)).filter(
        SaleTransaction.tenant_id == tenant.id,
        SaleTransaction.kind == "REFUND"
    ).scalar() or 0.0

    t_settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant.id).first()
    currency = t_settings.currency if t_settings else "INR"

    return AdminTenantOut(
        id=tenant.id,
        business_name=tenant.business_name,
        plan_tier=tenant.plan_tier,
        status=tenant.status,
        created_at=tenant.created_at,
        users_count=u_count,
        products_count=p_count,
        sales_count=s_count,
        total_revenue=round(float(tot_rev), 2),
        net_revenue=round(float(tot_rev) - float(tot_ref), 2),
        total_refunds=round(float(tot_ref), 2),
        average_order_value=round(float(tot_rev) / s_count, 2) if s_count > 0 else 0.0,
        currency=currency,
        low_stock_count=0
    )
