"""StockSense Multi-Tenant Context & Authorization Dependencies.

Defines request-scoped principal resolution, transaction-local tenant scoping,
and role-based permission dependencies.
"""

from typing import Callable, Generator, List, Optional, Tuple
from fastapi import Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.security import verify_jwt_token
from app.db.session import get_db, set_tenant_context
from app.models.tenant import Tenant, TenantMember
from app.models.user import User


class Principal:
    """Authenticated user context resolved from JWT and User table."""
    def __init__(self, user: User, subject: str, raw_payload: dict):
        self.user = user
        self.subject = subject
        self.raw_payload = raw_payload


class TenantContext:
    """Resolved tenant membership context."""
    def __init__(self, user: User, tenant: Tenant, member: TenantMember):
        self.user = user
        self.tenant = tenant
        self.member = member
        self.role = member.role
        self.tenant_id = tenant.id
        self.user_id = user.id


def get_current_principal(
    request: Request,
    authorization: Optional[str] = Header(None),
    token_param: Optional[str] = Query(None, alias="token"),
    db: Session = Depends(get_db)
) -> Principal:
    """Extract and verify Bearer JWT token; resolve or upsert user identity.

    Supports both 'Authorization: Bearer <token>' header and '?token=<token>'
    query parameter for direct browser downloads.
    """
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1]
    elif token_param:
        token = token_param

    if not token:
        raise UnauthorizedException("Missing or malformed Authorization header")

    try:
        payload = verify_jwt_token(token)
    except ValueError as e:
        raise UnauthorizedException(str(e))

    subject = payload.get("sub")
    if not subject:
        raise UnauthorizedException("Token missing 'sub' subject claim")

    # Resolve or upsert user
    user = db.query(User).filter(User.clerk_user_id == subject).first()
    if not user:
        # Create user from identity claims (never trusting client-supplied role or tenant)
        email = payload.get("email") or f"{subject}@stocksense.local"
        full_name = payload.get("name") or payload.get("full_name") or "User"
        user = User(
            clerk_user_id=subject,
            email=email,
            full_name=full_name
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    return Principal(user=user, subject=subject, raw_payload=payload)


def get_current_membership(
    request: Request,
    tenant_param: Optional[str] = Query(None, alias="tenant_id"),
    principal: Principal = Depends(get_current_principal),
    db: Session = Depends(get_db)
) -> Optional[TenantContext]:
    """Resolve active tenant membership for the authenticated user.

    Supports X-Tenant-ID header and ?tenant_id= query param for multi-tenant switching.
    """
    user = principal.user
    requested_tenant_id = request.headers.get("X-Tenant-ID") or tenant_param

    member = None
    if requested_tenant_id:
        try:
            member = (
                db.query(TenantMember)
                .filter(TenantMember.user_id == user.id, TenantMember.tenant_id == requested_tenant_id)
                .first()
            )
        except Exception:
            pass

    if not member:
        member = (
            db.query(TenantMember)
            .filter(TenantMember.user_id == user.id)
            .first()
        )

    if member:
        if not member.is_active:
            raise ForbiddenException("Your user account has been deactivated for this business")

        tenant = db.query(Tenant).filter(Tenant.id == member.tenant_id).first()
        if not tenant:
            raise ForbiddenException("Associated business tenant not found")

        if tenant.status == "suspended":
            raise ForbiddenException("Business account is suspended. Please contact platform support.")

        return TenantContext(user=user, tenant=tenant, member=member)

    # If user is a platform administrator without direct membership, allow inspecting only if explicit X-Tenant-ID is provided
    from app.core.config import settings
    from uuid import uuid4
    is_admin = user.email in settings.PLATFORM_ADMIN_IDENTITIES or user.clerk_user_id in settings.PLATFORM_ADMIN_IDENTITIES
    if is_admin and requested_tenant_id:
        tenant = None
        try:
            tenant = db.query(Tenant).filter(Tenant.id == requested_tenant_id).first()
        except Exception:
            pass

        if tenant:
            dummy_member = TenantMember(
                id=uuid4(),
                tenant_id=tenant.id,
                user_id=user.id,
                role="OWNER",
                is_active=True
            )
            return TenantContext(user=user, tenant=tenant, member=dummy_member)

    return None


def get_tenant_context(
    membership: Optional[TenantContext] = Depends(get_current_membership)
) -> TenantContext:
    """Enforces that the user has an active business membership."""
    if not membership:
        raise ForbiddenException("User has not joined or created a business. Onboarding required.")
    return membership


def get_tenant_session(
    context: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_db)
) -> Generator[Session, None, None]:
    """Yield a database session configured with transaction-local RLS variables.

    Executes:
    SELECT set_config('app.current_tenant_id', :tenant_id, true)
    SELECT set_config('app.current_user_id', :user_id, true)
    SELECT set_config('app.current_role', :role, true)
    """
    set_tenant_context(
        db,
        tenant_id=str(context.tenant_id),
        user_id=str(context.user_id),
        role=context.role
    )
    try:
        yield db
    finally:
        pass


def require_role(allowed_roles: List[str]) -> Callable:
    """Dependency factory checking that the user holds an approved role."""
    def role_checker(context: TenantContext = Depends(get_tenant_context)) -> TenantContext:
        if context.role not in allowed_roles:
            raise ForbiddenException(
                f"Action forbidden. Required role: {', '.join(allowed_roles)}. Your role: {context.role}"
            )
        return context
    return role_checker
