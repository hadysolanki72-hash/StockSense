from typing import Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import create_access_token
from app.core.tenant import Principal, TenantContext, get_current_membership, get_current_principal
from app.db.session import get_db
from app.models.tenant import Tenant, TenantMember
from app.schemas.auth import (
    AcceptInvitationRequest,
    LoginRequest,
    LoginResponse,
    MeResponse,
    OnboardingBusinessRequest,
    RegisterRequest,
    TenantContextOut,
    TenantSettingsSummary,
    TenantSummary,
    UserOut
)
from app.services.auth_service import AuthService

router = APIRouter(tags=["Authentication & Onboarding"])


@router.post("/auth/login", response_model=LoginResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    """Local development login endpoint."""
    user = AuthService.authenticate_user(db, data.email, data.password)
    access_token = create_access_token(
        subject=user.clerk_user_id,
        extra_claims={"email": user.email, "name": user.full_name}
    )
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user)
    )


@router.post("/auth/register", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    """Local development user registration endpoint."""
    user = AuthService.register_user(db, data.email, data.password, data.full_name)
    access_token = create_access_token(
        subject=user.clerk_user_id,
        extra_claims={"email": user.email, "name": user.full_name}
    )
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserOut.model_validate(user)
    )


@router.get("/auth/me", response_model=MeResponse)
@router.get("/me", response_model=MeResponse)
def get_me(
    principal: Principal = Depends(get_current_principal),
    membership: Optional[TenantContext] = Depends(get_current_membership),
    db: Session = Depends(get_db)
):
    """Retrieve currently authenticated user, resolved active tenant, role, and available business list."""
    user = principal.user
    is_admin = (
        user.email in settings.PLATFORM_ADMIN_IDENTITIES
        or user.clerk_user_id in settings.PLATFORM_ADMIN_IDENTITIES
        or "admin" in user.email.lower()
    )

    tenant_summary = None
    role = None
    settings_summary = None
    active_tenant_out = None

    if membership:
        tenant_summary = TenantSummary.model_validate(membership.tenant)
        role = membership.role
        active_tenant_out = TenantContextOut(
            tenant_id=membership.tenant.id,
            tenant_name=membership.tenant.business_name,
            plan_tier=membership.tenant.plan_tier,
            role=membership.role
        )
        if membership.tenant.settings:
            settings_summary = TenantSettingsSummary.model_validate(membership.tenant.settings)

    # Collect all available tenant memberships for this user
    members = db.query(TenantMember).filter(
        TenantMember.user_id == user.id,
        TenantMember.is_active == True
    ).all()

    available_map = {}
    for m in members:
        t = db.query(Tenant).filter(Tenant.id == m.tenant_id).first()
        if t and t.status != "suspended":
            available_map[t.id] = TenantContextOut(
                tenant_id=t.id,
                tenant_name=t.business_name,
                plan_tier=t.plan_tier,
                role=m.role
            )

    # If user is a platform administrator, grant visibility to all active businesses
    if is_admin:
        all_tenants = db.query(Tenant).filter(Tenant.status != "suspended").all()
        for t in all_tenants:
            if t.id not in available_map:
                available_map[t.id] = TenantContextOut(
                    tenant_id=t.id,
                    tenant_name=t.business_name,
                    plan_tier=t.plan_tier,
                    role="OWNER"
                )

    available_tenants = list(available_map.values())

    # Fallback if membership wasn't directly resolved
    if not active_tenant_out and available_tenants:
        active_tenant_out = available_tenants[0]
        role = active_tenant_out.role

    return MeResponse(
        user=UserOut.model_validate(user),
        tenant=tenant_summary,
        role=role,
        settings=settings_summary,
        active_tenant=active_tenant_out,
        available_tenants=available_tenants,
        is_platform_admin=is_admin
    )


@router.post("/auth/onboard", status_code=status.HTTP_201_CREATED)
@router.post("/onboarding/business", status_code=status.HTTP_201_CREATED)
def onboard_business(
    data: OnboardingBusinessRequest,
    principal: Principal = Depends(get_current_principal),
    db: Session = Depends(get_db)
):
    """Create a new business tenant, initialize settings, and establish the caller as OWNER."""
    tenant, member = AuthService.create_business_and_owner(db, principal.user, data)
    return {
        "tenant_id": tenant.id,
        "business_name": tenant.business_name,
        "role": member.role,
        "message": "Business tenant successfully created and configured."
    }


@router.post("/auth/accept-invitation", status_code=status.HTTP_200_OK)
@router.post("/onboarding/accept-invitation", status_code=status.HTTP_200_OK)
def accept_invitation(
    data: AcceptInvitationRequest,
    principal: Principal = Depends(get_current_principal),
    db: Session = Depends(get_db)
):
    """Accept an owner-issued invitation link and join as CASHIER."""
    member = AuthService.accept_cashier_invitation(db, principal.user, data.token)
    return {
        "tenant_id": member.tenant_id,
        "role": member.role,
        "message": "Invitation accepted successfully. You now have Cashier access."
    }
