"""StockSense Authentication & Onboarding Business Logic Service."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple
from uuid import UUID, uuid4
from sqlalchemy.orm import Session
from app.core.exceptions import ConflictException, NotFoundException, UnauthorizedException
from app.core.security import get_password_hash, verify_password
from app.models.category import Category
from app.models.tenant import InvoiceCounter, Tenant, TenantInvitation, TenantMember, TenantSettings
from app.models.user import User
from app.schemas.auth import OnboardingBusinessRequest
from app.services.audit_service import AuditService


class AuthService:
    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> User:
        """Authenticate an email and password in local development mode."""
        user = db.query(User).filter(User.email == email).first()
        if not user or not user.password_hash:
            raise UnauthorizedException("Invalid email or password")

        if not verify_password(password, user.password_hash):
            raise UnauthorizedException("Invalid email or password")

        return user

    @staticmethod
    def register_user(db: Session, email: str, password: str, full_name: str) -> User:
        """Register a new user account for local development mode."""
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            raise ConflictException(f"User with email '{email}' already exists")

        new_user = User(
            clerk_user_id=f"local_{uuid4().hex[:16]}",
            email=email,
            full_name=full_name,
            password_hash=get_password_hash(password)
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return new_user

    @staticmethod
    def create_business_and_owner(
        db: Session,
        user: User,
        data: OnboardingBusinessRequest
    ) -> Tuple[Tenant, TenantMember]:
        """Onboard a new business in ONE database transaction.

        Creates:
        1. Tenant
        2. TenantSettings
        3. TenantMember (Role: OWNER)
        4. InvoiceCounter (starting at 1)
        5. Default 'General' Category
        6. Append-only AuditLog
        """
        # Enforce D8: single tenant membership per user in v1
        existing_membership = db.query(TenantMember).filter(TenantMember.user_id == user.id).first()
        if existing_membership:
            raise ConflictException("User already belongs to an active business tenant")

        tenant = Tenant(
            business_name=data.business_name,
            plan_tier="free",
            status="active"
        )
        db.add(tenant)
        db.flush()  # Generate tenant.id

        settings = TenantSettings(
            tenant_id=tenant.id,
            currency=data.currency,
            tax_label=data.tax_label,
            tax_rate=data.tax_rate,
            tax_inclusive=data.tax_inclusive,
            address=data.address,
            phone=data.phone,
            gstin_or_tax_id=data.gstin_or_tax_id,
            low_stock_default_threshold=10,
            dead_stock_days=90
        )
        db.add(settings)

        member = TenantMember(
            tenant_id=tenant.id,
            user_id=user.id,
            role="OWNER",
            is_active=True
        )
        db.add(member)

        invoice_counter = InvoiceCounter(
            tenant_id=tenant.id,
            next_number=1
        )
        db.add(invoice_counter)

        # Seed default category for immediate POS and inventory readiness
        default_category = Category(
            tenant_id=tenant.id,
            name="General"
        )
        db.add(default_category)

        # Log audit event
        AuditService.log_event(
            db=db,
            tenant_id=tenant.id,
            user_id=user.id,
            action="CREATE_BUSINESS",
            entity_type="tenant",
            entity_id=tenant.id,
            changes={"business_name": data.business_name, "currency": data.currency}
        )

        db.commit()
        db.refresh(tenant)
        db.refresh(member)
        return tenant, member

    @staticmethod
    def create_cashier_invitation(
        db: Session,
        tenant_id: UUID,
        current_user_id: UUID,
        email: str
    ) -> Tuple[TenantInvitation, str]:
        """Generate a single-use expiring invitation token for a new cashier."""
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)

        invitation = TenantInvitation(
            tenant_id=tenant_id,
            email=email,
            role="CASHIER",
            token_hash=token_hash,
            expires_at=expires_at,
            created_by=current_user_id
        )
        db.add(invitation)
        db.commit()
        db.refresh(invitation)

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=current_user_id,
            action="INVITE_CASHIER",
            entity_type="tenant_invitation",
            entity_id=invitation.id,
            changes={"email": email, "role": "CASHIER"}
        )
        db.commit()

        return invitation, raw_token

    @staticmethod
    def accept_cashier_invitation(
        db: Session,
        user: User,
        token: str
    ) -> TenantMember:
        """Accept an invitation token and grant CASHIER membership."""
        existing_membership = db.query(TenantMember).filter(TenantMember.user_id == user.id).first()
        if existing_membership:
            raise ConflictException("User already belongs to a business tenant")

        token_hash = hashlib.sha256(token.encode()).hexdigest()
        now = datetime.now(timezone.utc)

        invitation = (
            db.query(TenantInvitation)
            .filter(
                TenantInvitation.token_hash == token_hash,
                TenantInvitation.accepted_at.is_(None)
            )
            .first()
        )
        if not invitation:
            raise NotFoundException("Invalid or already accepted invitation token")

        exp = invitation.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < now:
            raise ConflictException("This invitation link has expired. Please ask the business owner to re-invite you.")

        member = TenantMember(
            id=uuid4(),
            tenant_id=invitation.tenant_id,
            user_id=user.id,
            role="CASHIER",
            is_active=True
        )
        db.add(member)
        db.flush()
        invitation.accepted_at = now

        AuditService.log_event(
            db=db,
            tenant_id=invitation.tenant_id,
            user_id=user.id,
            action="ACCEPT_INVITATION",
            entity_type="tenant_member",
            entity_id=member.id,
            changes={"email": user.email, "role": "CASHIER"}
        )

        db.commit()
        db.refresh(member)
        return member
