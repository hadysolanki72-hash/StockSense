"""StockSense Business Settings, Cashiers & Audit Log Router."""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundException
from app.core.tenant import TenantContext, get_tenant_session, require_role
from app.models.audit import AuditLog
from app.models.tenant import TenantInvitation, TenantMember, TenantSettings
from app.models.user import User
from app.schemas.audit import AuditLogOut
from app.schemas.pagination import PaginatedResponse
from app.schemas.tenant import (
    CashierCreate,
    CashierInviteOut,
    CashierOut,
    CashierUpdate,
    TenantSettingsOut,
    TenantSettingsUpdate
)
from app.services.audit_service import AuditService
from app.services.auth_service import AuthService

router = APIRouter(tags=["Business & Settings"])


# =============================================================================
# SETTINGS
# =============================================================================
@router.get("/business/settings", response_model=TenantSettingsOut)
def get_settings(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == ctx.tenant_id).first()
    if not settings:
        raise NotFoundException("Settings not found for this tenant")
    return settings


@router.patch("/business/settings", response_model=TenantSettingsOut)
def update_settings(
    data: TenantSettingsUpdate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == ctx.tenant_id).first()
    if not settings:
        raise NotFoundException("Settings not found for this tenant")

    changes = {}
    for field, val in data.model_dump(exclude_unset=True).items():
        old_val = getattr(settings, field)
        setattr(settings, field, val)
        changes[field] = (old_val, val)

    AuditService.log_event(
        db=db,
        tenant_id=ctx.tenant_id,
        user_id=ctx.user_id,
        action="UPDATE_SETTINGS",
        entity_type="tenant_settings",
        entity_id=ctx.tenant_id,
        changes=changes
    )
    db.commit()
    db.refresh(settings)
    return settings


# =============================================================================
# CASHIER MANAGEMENT
# =============================================================================
@router.get("/cashiers", response_model=List[CashierOut])
def list_cashiers(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    members = (
        db.query(TenantMember, User)
        .join(User, TenantMember.user_id == User.id)
        .filter(TenantMember.tenant_id == ctx.tenant_id, TenantMember.role == "CASHIER")
        .all()
    )
    return [
        CashierOut(
            member_id=m.id,
            user_id=u.id,
            email=u.email,
            full_name=u.full_name,
            role=m.role,
            is_active=m.is_active,
            created_at=m.created_at
        )
        for m, u in members
    ]


@router.post("/cashiers", response_model=CashierInviteOut, status_code=status.HTTP_201_CREATED)
def invite_cashier(
    data: CashierCreate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    invitation, raw_token = AuthService.create_cashier_invitation(
        db=db,
        tenant_id=ctx.tenant_id,
        current_user_id=ctx.user_id,
        email=data.email
    )
    invite_url = f"/join?token={raw_token}"
    return CashierInviteOut(
        invitation_id=invitation.id,
        email=invitation.email,
        invitation_link=invite_url,
        expires_at=invitation.expires_at
    )


@router.patch("/cashiers/{member_id}", response_model=CashierOut)
def update_cashier(
    member_id: UUID,
    data: CashierUpdate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    member = (
        db.query(TenantMember)
        .filter(TenantMember.tenant_id == ctx.tenant_id, TenantMember.id == member_id, TenantMember.role == "CASHIER")
        .first()
    )
    if not member:
        raise NotFoundException("Cashier member not found")

    user = db.query(User).filter(User.id == member.user_id).first()

    if data.is_active is not None:
        member.is_active = data.is_active
    if data.full_name and user:
        user.full_name = data.full_name.strip()

    AuditService.log_event(
        db=db,
        tenant_id=ctx.tenant_id,
        user_id=ctx.user_id,
        action="UPDATE_CASHIER",
        entity_type="tenant_member",
        entity_id=member.id,
        changes=data.model_dump(exclude_unset=True)
    )
    db.commit()

    return CashierOut(
        member_id=member.id,
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=member.role,
        is_active=member.is_active,
        created_at=member.created_at
    )


# =============================================================================
# AUDIT LOGS
# =============================================================================
@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogOut])
def get_audit_logs(
    action: str = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    query = (
        db.query(AuditLog, User.full_name)
        .join(User, AuditLog.user_id == User.id)
        .filter(AuditLog.tenant_id == ctx.tenant_id)
    )
    if action:
        query = query.filter(AuditLog.action == action.upper())

    total = query.count()
    results = (
        query.order_by(AuditLog.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [
        AuditLogOut(
            id=log.id,
            user_id=log.user_id,
            user_name=full_name,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=log.entity_id,
            changes=log.changes,
            ip_address=log.ip_address,
            created_at=log.created_at
        )
        for log, full_name in results
    ]
    return PaginatedResponse[AuditLogOut](
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )
