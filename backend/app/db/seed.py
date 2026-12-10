"""StockSense Commercial Single-Tenant (Walkmart Supermarket) Dataset Seeder.

Seeds Walkmart Supermarket with rich FMCG retail catalog and team accounts:
1. Owner:
   - Name: Rakesh Patel
   - Email: rakeshpatel@walkmart.com
   - Password: OWNERPASSWORD123#
2. Cashiers (Operating simultaneously):
   - Manan Patel (mananpatel@walkmart.com / CASHIERPASSWORD26)
   - Dev Patel (devpatel@walkmart.com / CASHIERPASSWORD26)
   - Jugal Patel (jugalpatel@walkmart.com / CASHIERPASSWORD26)
3. Platform Administrator:
   - admin@stocksense.local / adminpassword
"""

import argparse
import random
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.alert import StockAlert
from app.models.audit import AuditLog
from app.models.category import Category
from app.models.product import InventoryMovement, Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.supplier import Supplier
from app.models.tenant import InvoiceCounter, Tenant, TenantMember, TenantSettings
from app.models.user import User

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def seed_tenant_sales(
    db: Session,
    tenant_id,
    cashier_users,
    owner_user,
    products,
    invoice_prefix: str = "WM-",
    days_back: int = 60,
    txns_count: int = 60,
    refund_count: int = 2
):
    """Generate realistic sales transactions with realistic line items and dates."""
    now = datetime.now(timezone.utc)
    active_prods = [p for p in products if p.stock_quantity > 0 and not p.name.endswith("(Dead Stock)")]
    if not active_prods:
        active_prods = products

    customer_names = [
        "Rohan Gupta", "Priya Nair", "Aditya Sharma", "Sunita Kulkarni",
        "Vikram Malhotra", "Ananya Deshmukh", "Rahul Verma", "Kavita Iyer",
        "Sameer Joshi", "Neha Bansal", "Deepak Mehta", "Shweta Rao",
        "Arjun Kapoor", "Meenakshi Sundaram", "Pooja Hegde", "Varun Dhawan",
        None, None, None  # Walk-in unidentified customers
    ]

    created_txns = []

    for i in range(txns_count):
        day_offset = random.randint(1, days_back)
        sale_time = now - timedelta(days=day_offset, hours=random.randint(8, 20), minutes=random.randint(0, 59))
        inv_num = f"{invoice_prefix}{1000 + i}"

        basket_size = random.choice([1, 1, 2, 2, 3, 4])
        selected_items = random.sample(active_prods, min(basket_size, len(active_prods)))

        subtotal = 0.0
        line_records = []
        for p in selected_items:
            qty = random.choice([1, 1, 2, 3])
            line_tot = float(p.unit_price) * qty
            subtotal += line_tot
            line_records.append((p, qty, line_tot))

        tax_amt = round(subtotal * 0.05, 2)
        grand_tot = round(subtotal + tax_amt, 2)

        assigned_cashier = cashier_users[i % len(cashier_users)]

        s_txn = SaleTransaction(
            tenant_id=tenant_id,
            invoice_number=inv_num,
            cashier_id=assigned_cashier.id,
            status="COMPLETED",
            kind="SALE",
            subtotal=round(subtotal, 2),
            discount_total=0.0,
            tax_total=tax_amt,
            total_amount=grand_tot,
            payment_method=random.choice(["UPI", "UPI", "CARD", "CASH"]),
            tax_rate_snapshot=5.0,
            tax_inclusive_snapshot=False,
            idempotency_key=f"seed_{tenant_id}_{inv_num}",
            customer_name=random.choice(customer_names),
            created_at=sale_time
        )
        db.add(s_txn)
        db.flush()
        created_txns.append(s_txn)

        for p_item, qty, line_tot in line_records:
            db.add(SaleItem(
                tenant_id=tenant_id,
                transaction_id=s_txn.id,
                product_id=p_item.id,
                product_name_snapshot=p_item.name,
                sku_snapshot=p_item.sku,
                quantity=qty,
                unit_price_at_sale=float(p_item.unit_price),
                unit_cost_at_sale=float(p_item.cost_price or (p_item.unit_price * Decimal("0.7"))),
                line_discount=0.0,
                line_total=round(line_tot, 2)
            ))

    # Add compensating refund transactions
    for r in range(refund_count):
        if not created_txns:
            break
        orig = random.choice(created_txns)
        ref_amt = round(float(orig.total_amount) * 0.5, 2)
        ref_time = orig.created_at + timedelta(days=random.randint(1, 3))
        if ref_time > now:
            ref_time = now - timedelta(hours=1)

        ref_txn = SaleTransaction(
            tenant_id=tenant_id,
            invoice_number=f"CN-{invoice_prefix}{500 + r}",
            cashier_id=owner_user.id,
            status="COMPLETED",
            kind="REFUND",
            original_transaction_id=orig.id,
            subtotal=ref_amt,
            discount_total=0.0,
            tax_total=round(ref_amt * 0.05, 2),
            total_amount=round(ref_amt * 1.05, 2),
            payment_method=orig.payment_method,
            tax_rate_snapshot=5.0,
            tax_inclusive_snapshot=False,
            idempotency_key=f"seed_refund_{tenant_id}_{r}",
            customer_name=orig.customer_name,
            created_at=ref_time
        )
        db.add(ref_txn)
        db.flush()

        first_item = orig.items[0] if orig.items else None
        if first_item:
            db.add(SaleItem(
                tenant_id=tenant_id,
                transaction_id=ref_txn.id,
                product_id=first_item.product_id,
                product_name_snapshot=first_item.product_name_snapshot,
                sku_snapshot=first_item.sku_snapshot,
                quantity=1,
                unit_price_at_sale=first_item.unit_price_at_sale,
                unit_cost_at_sale=first_item.unit_cost_at_sale,
                line_discount=0.0,
                line_total=round(ref_amt, 2)
            ))
    db.flush()


def seed_tenant_alerts(db: Session, tenant_id):
    """Seed contextual low stock and out of stock alerts based on actual inventory."""
    now = datetime.now(timezone.utc)
    prods = db.query(Product).filter(Product.tenant_id == tenant_id).all()
    for p in prods:
        if p.stock_quantity == 0:
            existing = db.query(StockAlert).filter(StockAlert.tenant_id == tenant_id, StockAlert.product_id == p.id, StockAlert.status == "OPEN").first()
            if not existing:
                db.add(StockAlert(
                    tenant_id=tenant_id,
                    product_id=p.id,
                    alert_type="OUT_OF_STOCK",
                    severity="CRITICAL",
                    status="OPEN",
                    stock_at_trigger=0,
                    triggered_at=now - timedelta(days=random.randint(1, 5))
                ))
        elif p.stock_quantity <= p.reorder_threshold:
            existing = db.query(StockAlert).filter(StockAlert.tenant_id == tenant_id, StockAlert.product_id == p.id, StockAlert.status == "OPEN").first()
            if not existing:
                db.add(StockAlert(
                    tenant_id=tenant_id,
                    product_id=p.id,
                    alert_type="LOW_STOCK",
                    severity="HIGH",
                    status="OPEN",
                    stock_at_trigger=p.stock_quantity,
                    triggered_at=now - timedelta(days=random.randint(1, 7))
                ))
    db.flush()


def seed_tenant_audit_logs(db: Session, tenant_id, owner_user, cashier_users):
    """Seed realistic regulatory audit log entries for business activity."""
    now = datetime.now(timezone.utc)
    cashier_user = cashier_users[0]
    actions = [
        ("SETTINGS_UPDATE", "TenantSettings", {"tax_rate": "5.00", "currency": "INR"}, owner_user.id, 40),
        ("PRODUCT_CREATE", "Product", {"sku": "INIT_CATALOG", "name": "Catalog Ingestion"}, owner_user.id, 35),
        ("CASHIER_INVITE", "TenantMember", {"role": "CASHIER", "status": "active"}, owner_user.id, 30),
        ("STOCK_ADJUSTMENT", "Product", {"reason": "DAMAGED_IN_TRANSIT", "quantity_delta": -2}, cashier_user.id, 12),
        ("PRICE_UPDATE", "Product", {"previous_unit_price": 99.0, "new_unit_price": 105.0}, owner_user.id, 8),
        ("STOCK_RECONCILIATION", "Inventory", {"notes": "Monthly physical inventory audit"}, owner_user.id, 3),
    ]
    for action, entity, changes, user_id, days_ago in actions:
        db.add(AuditLog(
            tenant_id=tenant_id,
            user_id=user_id,
            action=action,
            entity_type=entity,
            changes=changes,
            ip_address="192.168.1.105",
            created_at=now - timedelta(days=days_ago, hours=random.randint(1, 10))
        ))
    db.flush()


def get_or_create_user(db: Session, email: str, clerk_id: str, full_name: str, password: str = "password123") -> User:
    """Safely fetch or create user with hashed credentials."""
    u = db.query(User).filter((User.email == email) | (User.clerk_user_id == clerk_id)).first()
    if not u:
        u = User(
            clerk_user_id=clerk_id,
            email=email,
            full_name=full_name,
            password_hash=get_password_hash(password)
        )
        db.add(u)
        db.flush()
    else:
        u.password_hash = get_password_hash(password)
        u.full_name = full_name
        u.email = email
        db.flush()
    return u


def seed():
    if settings.APP_ENV == "production":
        print("[ERROR] Demo seeder strictly refused to run in APP_ENV='production'.")
        sys.exit(1)

    Base.metadata.create_all(bind=engine)
    db: Session = SessionLocal()

    try:
        print("[INFO] Seeding StockSense Walkmart Supermarket single-customer dataset...")

        # =====================================================================
        # 1. BUSINESS: WALKMART SUPERMARKET (Only Customer)
        # =====================================================================
        t_walkmart = db.query(Tenant).filter(Tenant.business_name == "Walkmart Supermarket").first()
        if not t_walkmart:
            t_walkmart = Tenant(business_name="Walkmart Supermarket", plan_tier="enterprise", status="active")
            db.add(t_walkmart)
            db.flush()

            db.add(TenantSettings(
                tenant_id=t_walkmart.id,
                currency="INR",
                timezone="Asia/Kolkata",
                tax_label="GST",
                tax_rate=Decimal("5.00"),
                tax_inclusive=False,
                invoice_prefix="WM-",
                address="Level 1, Nexus Grand Galleria, Bandra Kurla Complex, Mumbai 400051",
                phone="+91 22 6123 9000",
                gstin_or_tax_id="27WALK1234F1Z8",
                low_stock_default_threshold=12,
                dead_stock_days=90
            ))
            db.add(InvoiceCounter(tenant_id=t_walkmart.id, next_number=1065))

            # Owner
            u_wm_owner = get_or_create_user(
                db, "rakeshpatel@walkmart.com", "user_walkmart_rakesh_patel", "Rakesh Patel", "OWNERPASSWORD123#"
            )
            # 3 Cashiers
            u_wm_c1 = get_or_create_user(
                db, "mananpatel@walkmart.com", "user_walkmart_manan_patel", "Manan Patel", "CASHIERPASSWORD26"
            )
            u_wm_c2 = get_or_create_user(
                db, "devpatel@walkmart.com", "user_walkmart_dev_patel", "Dev Patel", "CASHIERPASSWORD26"
            )
            u_wm_c3 = get_or_create_user(
                db, "jugalpatel@walkmart.com", "user_walkmart_jugal_patel", "Jugal Patel", "CASHIERPASSWORD26"
            )

            db.add(TenantMember(tenant_id=t_walkmart.id, user_id=u_wm_owner.id, role="OWNER", is_active=True))
            db.add(TenantMember(tenant_id=t_walkmart.id, user_id=u_wm_c1.id, role="CASHIER", is_active=True))
            db.add(TenantMember(tenant_id=t_walkmart.id, user_id=u_wm_c2.id, role="CASHIER", is_active=True))
            db.add(TenantMember(tenant_id=t_walkmart.id, user_id=u_wm_c3.id, role="CASHIER", is_active=True))

            wm_cats = [
                Category(tenant_id=t_walkmart.id, name="Dairy, Butter & Cheese"),
                Category(tenant_id=t_walkmart.id, name="Beverages & Specialty Teas"),
                Category(tenant_id=t_walkmart.id, name="Bakery & Confectionery"),
                Category(tenant_id=t_walkmart.id, name="Pantry Staples & Grains"),
                Category(tenant_id=t_walkmart.id, name="Snacks & Savouries"),
                Category(tenant_id=t_walkmart.id, name="Personal Hygiene & Grooming"),
                Category(tenant_id=t_walkmart.id, name="Household & Laundry Care"),
            ]
            db.add_all(wm_cats)
            db.flush()

            wm_sup1 = Supplier(tenant_id=t_walkmart.id, name="Amul Gujarat Cooperative Milk Fed.", contact_name="Jayesh Patel", email="supply@amul.coop", phone="+91 22 2685 0001", address="Anand, Gujarat")
            wm_sup2 = Supplier(tenant_id=t_walkmart.id, name="Nestlé India Wholesale Logistics", contact_name="Karan Malhotra", email="dist@nestle.in", phone="+91 22 4005 8899", address="Powai, Mumbai")
            wm_sup3 = Supplier(tenant_id=t_walkmart.id, name="Hindustan Unilever Regional Depot", contact_name="Meera Sen", email="orders@huldist.in", phone="+91 22 3983 0000", address="Andheri East, Mumbai")
            wm_sup4 = Supplier(tenant_id=t_walkmart.id, name="ITC Foods Supply Chain", contact_name="Sanjay Joshi", email="fmcg@itclimited.in", phone="+91 22 2490 1200", address="Worli, Mumbai")
            db.add_all([wm_sup1, wm_sup2, wm_sup3, wm_sup4])
            db.flush()

            wm_prods_data = [
                ("AML-MILK-TON-1L", "890123301001", "Amul Taaza Toned Fresh Milk 1L Tetra", wm_cats[0].id, wm_sup1.id, 74.0, 58.0, 80, 20),
                ("AML-BTR-500G", "890123301002", "Amul Pasteurised Salted Butter 500g", wm_cats[0].id, wm_sup1.id, 275.0, 220.0, 8, 15),
                ("AML-CHS-BLOK-200", "890123301003", "Amul Processed Cheese Block 200g", wm_cats[0].id, wm_sup1.id, 135.0, 102.0, 25, 10),
                ("AML-PANEER-200G", "890123301004", "Amul Malai Fresh Paneer 200g Pack", wm_cats[0].id, wm_sup1.id, 95.0, 72.0, 5, 10),
                ("MTH-CURD-400G", "890123301005", "Mother Dairy Classic Dahi 400g Tub", wm_cats[0].id, wm_sup1.id, 45.0, 32.0, 40, 12),
                ("NES-CLSC-200G", "890105885231", "Nescafé Classic Instant Coffee Glass Jar 200g", wm_cats[1].id, wm_sup2.id, 640.0, 490.0, 28, 8),
                ("RED-LBL-TEA-1KG", "890103001001", "Brooke Bond Red Label Strong Leaf Tea 1kg", wm_cats[1].id, wm_sup3.id, 510.0, 410.0, 45, 12),
                ("TAT-TEA-GOLD-500", "890103001002", "Tata Tea Gold Refreshing Blend 500g", wm_cats[1].id, wm_sup3.id, 320.0, 245.0, 35, 10),
                ("BRU-GOLD-100G", "890103001003", "Bru Gold 100% Pure Roasted Granulated Coffee 100g", wm_cats[1].id, wm_sup3.id, 330.0, 255.0, 20, 6),
                ("BRT-WHT-BRD-400", "890106301001", "Britannia Daily Fresh White Bread 400g", wm_cats[2].id, wm_sup4.id, 45.0, 32.0, 50, 15),
                ("BRT-BRN-BRD-400", "890106301002", "Britannia 100% Whole Wheat Brown Bread 400g", wm_cats[2].id, wm_sup4.id, 55.0, 38.0, 30, 10),
                ("PARLE-G-800G", "890171910101", "Parle-G Original Glucose Biscuits Family Pack 800g", wm_cats[2].id, wm_sup4.id, 90.0, 72.0, 60, 20),
                ("BRT-GOODAY-CASHEW", "890106301003", "Britannia Good Day Rich Cashew Cookies 600g", wm_cats[2].id, wm_sup4.id, 140.0, 108.0, 40, 12),
                ("OR-DARK-FANT-300", "890172518101", "Sunfeast Dark Fantasy Choco Fills 300g Box", wm_cats[2].id, wm_sup4.id, 160.0, 118.0, 25, 8),
                ("AASH-ATTA-10KG", "890172501001", "Aashirvaad Superior MP Sharbati Whole Wheat Atta 10kg", wm_cats[3].id, wm_sup4.id, 520.0, 420.0, 35, 10),
                ("DAAWAT-BAS-5KG", "890153700101", "Daawat Rozana Super Basmati Rice 5kg Bag", wm_cats[3].id, wm_sup4.id, 475.0, 375.0, 25, 8),
                ("TAT-SMPP-TOOR-1KG", "890404390101", "Tata Sampann Unpolished Toor Dal 1kg", wm_cats[3].id, wm_sup3.id, 195.0, 150.0, 30, 10),
                ("TAT-SMPP-MOONG-1K", "890404390102", "Tata Sampann Unpolished Moong Dal Split 1kg", wm_cats[3].id, wm_sup3.id, 165.0, 125.0, 25, 8),
                ("TAT-SALT-1KG", "890404390103", "Tata Salt Vacuum Evaporated Iodized Salt 1kg", wm_cats[3].id, wm_sup3.id, 28.0, 21.0, 12, 25),
                ("FRT-SUN-OIL-5L", "890600728101", "Fortune Sunlite Refined Sunflower Cooking Oil 5L Jar", wm_cats[3].id, wm_sup3.id, 690.0, 560.0, 6, 15),
                ("MGG-NOODLE-12PK", "890105886101", "Maggi 2-Minute Masala Instant Noodles 12-Pack 840g", wm_cats[4].id, wm_sup2.id, 168.0, 130.0, 10, 20),
                ("LAY-MAGIC-MAS-100", "890149110101", "Lay's India's Magic Masala Potato Chips 100g Party Pack", wm_cats[4].id, wm_sup2.id, 50.0, 38.0, 65, 20),
                ("KUR-MAS-MCH-90G", "890149120101", "Kurkure Masala Munch Crunchy Snacks 90g", wm_cats[4].id, wm_sup2.id, 30.0, 22.0, 50, 15),
                ("HLD-ALOO-BHUJIA-1K", "890406320101", "Haldiram's Nagpur Spicy Aloo Bhujia 1kg Pack", wm_cats[4].id, wm_sup4.id, 280.0, 215.0, 30, 10),
                ("DOVE-DEEP-MOIST-825", "890103069101", "Dove Deep Moisture Nourishing Body Wash 825ml", wm_cats[5].id, wm_sup3.id, 499.0, 360.0, 24, 6),
                ("DOVE-CREAM-BAR-3PK", "890103069102", "Dove Beauty Cream Bathing Bar 100g (Pack of 3)", wm_cats[5].id, wm_sup3.id, 210.0, 155.0, 35, 10),
                ("HNS-COOL-MNT-650", "890103070101", "Head & Shoulders Cool Menthol Anti-Dandruff Shampoo 650ml", wm_cats[5].id, wm_sup3.id, 599.0, 440.0, 20, 6),
                ("CLG-MAX-FRESH-150G", "890131401001", "Colgate MaxFresh Spicy Red Cooling Crystals Toothpaste 150g", wm_cats[5].id, wm_sup3.id, 125.0, 92.0, 45, 15),
                ("DET-LIQ-SOAP-900ML", "890117701002", "Dettol Liquid Handwash Refill Pouch Original Pine 900ml", wm_cats[5].id, wm_sup3.id, 189.0, 138.0, 30, 10),
                ("GIL-MACH3-BLD-4PK", "490243010101", "Gillette Mach3 Turbo Razor Replacement Blades 4-Pack", wm_cats[5].id, wm_sup3.id, 549.0, 410.0, 18, 5),
                ("SURF-EXCL-MATIC-4KG", "890103080101", "Surf Excel Matic Front Load Detergent Powder 4kg Box", wm_cats[6].id, wm_sup3.id, 890.0, 690.0, 22, 6),
                ("ARIEL-MATIC-4KG", "490243020101", "Ariel Matic Top Load Washing Powder 4kg Carton", wm_cats[6].id, wm_sup3.id, 840.0, 650.0, 18, 6),
                ("VIM-DISH-GEL-750ML", "890103080102", "Vim Lemon Dishwash Liquid Gel Bottle 750ml", wm_cats[6].id, wm_sup3.id, 155.0, 115.0, 35, 10),
                ("LYSOL-DISINF-1L", "890117702001", "Lysol All-Purpose Surface Disinfectant Floor Cleaner 1L", wm_cats[6].id, wm_sup3.id, 235.0, 175.0, 28, 8),
                ("ODONIL-ROOM-AIR-3PK", "890120701001", "Odonil Nature Room Air Freshener Blocks Assorted (Pack of 3)", wm_cats[6].id, wm_sup4.id, 175.0, 120.0, 25, 8),
                ("HIT-MOSQ-SPRAY-400", "890102301001", "Kala HIT Mosquito & Fly Killer Spray Aerosol Can 400ml", wm_cats[6].id, wm_sup4.id, 240.0, 175.0, 30, 8),
            ]

            wm_products = []
            for sku, bcode, name, cid, sid, uprice, cprice, stock, reorder in wm_prods_data:
                p = Product(
                    tenant_id=t_walkmart.id,
                    sku=sku,
                    barcode=bcode,
                    name=name,
                    category_id=cid,
                    supplier_id=sid,
                    unit_price=Decimal(str(uprice)),
                    cost_price=Decimal(str(cprice)),
                    stock_quantity=stock,
                    reorder_threshold=reorder,
                    is_active=True,
                    created_at=datetime.now(timezone.utc) - timedelta(days=120)
                )
                db.add(p)
                db.flush()
                wm_products.append(p)

            seed_tenant_alerts(db, t_walkmart.id)
            seed_tenant_audit_logs(db, t_walkmart.id, u_wm_owner, [u_wm_c1, u_wm_c2, u_wm_c3])
            seed_tenant_sales(
                db=db,
                tenant_id=t_walkmart.id,
                cashier_users=[u_wm_c1, u_wm_c2, u_wm_c3],
                owner_user=u_wm_owner,
                products=wm_products,
                invoice_prefix="WM-",
                days_back=60,
                txns_count=60,
                refund_count=2
            )

        # =====================================================================
        # 2. PLATFORM ADMINISTRATOR USER
        # =====================================================================
        admin_user = get_or_create_user(db, "admin@stocksense.local", "user_platform_admin", "Platform Administrator", "adminpassword")
        admin_user_io = get_or_create_user(db, "admin@stocksense.io", "user_platform_admin_io", "Platform Administrator (Cloud)", "adminpassword")

        db.commit()
        print("[SUCCESS] Walkmart Supermarket single-customer platform seeded successfully!")
        print("   • Business: Walkmart Supermarket")
        print("   • Owner:   Rakesh Patel (rakeshpatel@walkmart.com / OWNERPASSWORD123#)")
        print("   • Cashier 1: Manan Patel (mananpatel@walkmart.com / CASHIERPASSWORD26)")
        print("   • Cashier 2: Dev Patel   (devpatel@walkmart.com / CASHIERPASSWORD26)")
        print("   • Cashier 3: Jugal Patel (jugalpatel@walkmart.com / CASHIERPASSWORD26)")
        print("   • Platform Admin: admin@stocksense.local / adminpassword")

    except Exception as e:
        db.rollback()
        print(f"[ERROR] Error during seeding: {e}")
        raise
    finally:
        db.close()


def reset():
    if settings.APP_ENV == "production":
        print("[ERROR] Cannot reset demo data in production environment.")
        sys.exit(1)
    db: Session = SessionLocal()
    try:
        print("[INFO] Wiping all demo data...")
        db.query(AuditLog).delete()
        db.query(SaleItem).delete()
        db.query(SaleTransaction).delete()
        db.query(InventoryMovement).delete()
        db.query(StockAlert).delete()
        db.query(Product).delete()
        db.query(Category).delete()
        db.query(Supplier).delete()
        db.query(TenantMember).delete()
        db.query(TenantSettings).delete()
        db.query(InvoiceCounter).delete()
        db.query(Tenant).delete()
        db.query(User).delete()
        db.commit()
        print("[SUCCESS] Full reset completed.")
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="StockSense Multi-Tenant Seeder")
    parser.add_argument("--reset", action="store_true", help="Reset demo data")
    args = parser.parse_args()
    if args.reset:
        reset()
        seed()
    else:
        seed()
