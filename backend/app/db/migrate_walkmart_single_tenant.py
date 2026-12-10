"""Migration script to retain ONLY Walkmart Supermarket and configure user accounts:

Owner:
- Name: Rakesh Patel
- Email: rakeshpatel@walkmart.com
- Password: OWNERPASSWORD123#

Cashiers:
1) Manan Patel (mananpatel@walkmart.com / CASHIERPASSWORD26)
2) Dev Patel (devpatel@walkmart.com / CASHIERPASSWORD26)
3) Jugal Patel (jugalpatel@walkmart.com / CASHIERPASSWORD26)

All other tenants and extraneous users are pruned cleanly.
Platform Administrator (admin@stocksense.local / adminpassword) is preserved.
"""

import sys
import uuid
from decimal import Decimal
from sqlalchemy.orm import Session
from app.core.security import get_password_hash
from app.db.session import SessionLocal
from app.models.alert import StockAlert
from app.models.audit import AuditLog
from app.models.category import Category
from app.models.product import InventoryMovement, Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.supplier import Supplier
from app.models.tenant import InvoiceCounter, Tenant, TenantInvitation, TenantMember, TenantSettings
from app.models.user import User

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def get_or_create_user(db: Session, email: str, clerk_id: str, full_name: str, password: str) -> User:
    u = db.query(User).filter(User.email == email).first()
    if not u:
        u = db.query(User).filter(User.clerk_user_id == clerk_id).first()
    if not u:
        u = User(
            id=uuid.uuid4(),
            clerk_user_id=clerk_id,
            email=email,
            full_name=full_name,
            password_hash=get_password_hash(password)
        )
        db.add(u)
        db.flush()
    else:
        u.email = email
        u.full_name = full_name
        u.clerk_user_id = clerk_id
        u.password_hash = get_password_hash(password)
        db.flush()
    return u


def run_migration():
    db: Session = SessionLocal()
    try:
        print("[1/5] Finding Walkmart Supermarket tenant...")
        t_walkmart = db.query(Tenant).filter(Tenant.business_name == "Walkmart Supermarket").first()
        if not t_walkmart:
            # Fallback search
            t_walkmart = db.query(Tenant).filter(Tenant.business_name.ilike("%walkmart%")).first()

        if not t_walkmart:
            print("[ERROR] Walkmart Supermarket tenant not found! Please run seed first.")
            return

        print(f"  -> Found Walkmart Supermarket (ID: {t_walkmart.id})")

        print("[2/5] Deleting all other customer tenants...")
        other_tenants = db.query(Tenant).filter(Tenant.id != t_walkmart.id).all()
        for ot in other_tenants:
            print(f"  -> Removing tenant '{ot.business_name}' (ID: {ot.id})...")
            # Remove dependencies
            db.query(AuditLog).filter(AuditLog.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(SaleItem).filter(SaleItem.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(SaleTransaction).filter(SaleTransaction.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(InventoryMovement).filter(InventoryMovement.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(StockAlert).filter(StockAlert.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(Product).filter(Product.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(Category).filter(Category.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(Supplier).filter(Supplier.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(TenantInvitation).filter(TenantInvitation.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(TenantMember).filter(TenantMember.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(TenantSettings).filter(TenantSettings.tenant_id == ot.id).delete(synchronize_session=False)
            db.query(InvoiceCounter).filter(InvoiceCounter.tenant_id == ot.id).delete(synchronize_session=False)
            db.delete(ot)
        db.flush()

        print("[3/5] Setting up Walkmart User Accounts...")
        # 1. Owner: Rakesh Patel
        u_owner = get_or_create_user(
            db=db,
            email="rakeshpatel@walkmart.com",
            clerk_id="user_walkmart_rakesh_patel",
            full_name="Rakesh Patel",
            password="OWNERPASSWORD123#"
        )

        # 2. Cashier 1: Manan Patel
        u_cashier1 = get_or_create_user(
            db=db,
            email="mananpatel@walkmart.com",
            clerk_id="user_walkmart_manan_patel",
            full_name="Manan Patel",
            password="CASHIERPASSWORD26"
        )

        # 3. Cashier 2: Dev Patel
        u_cashier2 = get_or_create_user(
            db=db,
            email="devpatel@walkmart.com",
            clerk_id="user_walkmart_dev_patel",
            full_name="Dev Patel",
            password="CASHIERPASSWORD26"
        )

        # 4. Cashier 3: Jugal Patel
        u_cashier3 = get_or_create_user(
            db=db,
            email="jugalpatel@walkmart.com",
            clerk_id="user_walkmart_jugal_patel",
            full_name="Jugal Patel",
            password="CASHIERPASSWORD26"
        )

        # 5. Platform Admin (Preserve)
        u_admin = get_or_create_user(
            db=db,
            email="admin@stocksense.local",
            clerk_id="user_platform_admin",
            full_name="Platform Administrator",
            password="adminpassword"
        )
        u_admin_io = get_or_create_user(
            db=db,
            email="admin@stocksense.io",
            clerk_id="user_platform_admin_io",
            full_name="Platform Administrator (Cloud)",
            password="adminpassword"
        )

        # Update Walkmart memberships
        # Ensure all 4 Walkmart users have active membership
        target_members = [
            (u_owner, "OWNER"),
            (u_cashier1, "CASHIER"),
            (u_cashier2, "CASHIER"),
            (u_cashier3, "CASHIER"),
        ]

        # Remove previous Walkmart memberships for users other than these
        valid_user_ids = {u.id for u, _ in target_members}
        old_members = db.query(TenantMember).filter(
            TenantMember.tenant_id == t_walkmart.id,
            ~TenantMember.user_id.in_(valid_user_ids)
        ).all()
        for om in old_members:
            db.delete(om)
        db.flush()

        for user_obj, role in target_members:
            member = db.query(TenantMember).filter(
                TenantMember.tenant_id == t_walkmart.id,
                TenantMember.user_id == user_obj.id
            ).first()
            if not member:
                member = TenantMember(
                    tenant_id=t_walkmart.id,
                    user_id=user_obj.id,
                    role=role,
                    is_active=True
                )
                db.add(member)
            else:
                member.role = role
                member.is_active = True
        db.flush()

        print("[4/5] Distributing sales transactions among the 3 cashiers and owner...")
        # Reassign existing Walkmart sales across Manan, Dev, and Jugal so they all have sales history
        cashiers = [u_cashier1, u_cashier2, u_cashier3]
        wm_sales = db.query(SaleTransaction).filter(SaleTransaction.tenant_id == t_walkmart.id).order_by(SaleTransaction.created_at.asc()).all()
        for idx, sale in enumerate(wm_sales):
            if sale.kind == "REFUND":
                # Refunds processed by owner Rakesh Patel
                sale.cashier_id = u_owner.id
            else:
                # Distribute among cashiers: Manan, Dev, Jugal
                assigned_cashier = cashiers[idx % len(cashiers)]
                sale.cashier_id = assigned_cashier.id

        # Also update inventory movements & audit logs
        wm_movements = db.query(InventoryMovement).filter(InventoryMovement.tenant_id == t_walkmart.id).all()
        for idx, m in enumerate(wm_movements):
            if m.movement_type == "REFUND":
                m.created_by = u_owner.id
            else:
                m.created_by = cashiers[idx % len(cashiers)].id

        wm_audits = db.query(AuditLog).filter(AuditLog.tenant_id == t_walkmart.id).all()
        for idx, a in enumerate(wm_audits):
            if a.action in ("CREATE_PRODUCT", "UPDATE_PRODUCT", "PROCESS_REFUND"):
                a.user_id = u_owner.id
            else:
                a.user_id = cashiers[idx % len(cashiers)].id

        db.flush()

        print("[5/5] Pruning orphaned users...")
        keep_emails = {
            "rakeshpatel@walkmart.com",
            "mananpatel@walkmart.com",
            "devpatel@walkmart.com",
            "jugalpatel@walkmart.com",
            "admin@stocksense.local",
            "admin@stocksense.io"
        }
        orphaned_users = db.query(User).filter(~User.email.in_(keep_emails)).all()
        for ou in orphaned_users:
            # Check if user has any remaining memberships
            mem_count = db.query(TenantMember).filter(TenantMember.user_id == ou.id).count()
            sales_count = db.query(SaleTransaction).filter(SaleTransaction.cashier_id == ou.id).count()
            if mem_count == 0 and sales_count == 0:
                db.delete(ou)

        db.commit()
        print("\n=======================================================")
        print("  MIGRATION COMPLETE: SINGLE CUSTOMER (WALKMART) ONLY")
        print("=======================================================")
        print("Business: Walkmart Supermarket")
        print("  - Owner:   Rakesh Patel (rakeshpatel@walkmart.com / OWNERPASSWORD123#)")
        print("  - Cashier: Manan Patel  (mananpatel@walkmart.com  / CASHIERPASSWORD26)")
        print("  - Cashier: Dev Patel    (devpatel@walkmart.com    / CASHIERPASSWORD26)")
        print("  - Cashier: Jugal Patel  (jugalpatel@walkmart.com  / CASHIERPASSWORD26)")
        print("Platform Admin: admin@stocksense.local / adminpassword")
        print(f"Total Walkmart Sales preserved and distributed: {len(wm_sales)}")
        print("All other customer tenants have been purged.")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Migration failed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_migration()
