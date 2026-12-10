"""StockSense Pytest Configuration & Test Fixtures.

Configures test database session, authentication fixtures, and API test client.
Enforces that tests run exclusively against a database whose name ends in '_test'.
"""

import os
import uuid
from typing import Generator
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from app.core.config import settings
from app.core.security import create_access_token
from app.db.base import Base
from app.db.session import get_db, set_tenant_context
from app.main import app
from app.models.category import Category
from app.models.product import Product
from app.models.tenant import InvoiceCounter, Tenant, TenantMember, TenantSettings
from app.models.user import User

# Use test database URL or fallback to in-memory SQLite if PostgreSQL is not currently running
configured_test_url = os.environ.get("DATABASE_URL_TEST") or settings.DATABASE_URL_TEST

def is_db_available(url_str: str) -> bool:
    if not url_str or "sqlite" in url_str:
        return True
    try:
        from urllib.parse import urlparse
        import socket
        parsed = urlparse(url_str)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 5432
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.5)
        res = s.connect_ex((host, port))
        s.close()
        return res == 0
    except Exception:
        return False

if configured_test_url and "postgresql" in configured_test_url and is_db_available(configured_test_url):
    TEST_DB_URL = configured_test_url
    db_name = TEST_DB_URL.split("/")[-1].split("?")[0]
    if not db_name.endswith("_test"):
        raise RuntimeError(f"TEST DATABASE SAFETY VIOLATION: Database name '{db_name}' must end with '_test'")
else:
    TEST_DB_URL = "sqlite:///:memory:"

if "sqlite" in TEST_DB_URL:
    from sqlalchemy.pool import StaticPool
    test_engine = create_engine(
        TEST_DB_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )
else:
    test_engine = create_engine(TEST_DB_URL)

TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    """Create all schema tables for the test session."""
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture(autouse=True)
def clean_tables_between_tests():
    """Wipe all tables between tests to guarantee test isolation."""
    yield
    with test_engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide a database session."""
    session = TestSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    """TestClient overriding get_db to provide a thread-safe session per request."""
    def override_get_db():
        session = TestSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def tenant_a(db_session: Session):
    """Fixture creating Tenant A with Owner and Cashier."""
    t = Tenant(business_name="Tenant Alpha Retail", plan_tier="free", status="active")
    db_session.add(t)
    db_session.flush()

    s = TenantSettings(
        tenant_id=t.id,
        currency="INR",
        tax_label="GST",
        tax_rate=5.0,
        tax_inclusive=False,
        invoice_prefix="ALPHA-"
    )
    db_session.add(s)
    db_session.add(InvoiceCounter(tenant_id=t.id, next_number=1))

    owner_u = User(
        clerk_user_id=f"clerk_owner_a_{uuid.uuid4().hex[:8]}",
        email=f"owner_a_{uuid.uuid4().hex[:6]}@alpha.com",
        full_name="Alpha Owner"
    )
    cashier_u = User(
        clerk_user_id=f"clerk_cashier_a_{uuid.uuid4().hex[:8]}",
        email=f"cashier_a_{uuid.uuid4().hex[:6]}@alpha.com",
        full_name="Alpha Cashier"
    )
    db_session.add_all([owner_u, cashier_u])
    db_session.flush()

    db_session.add(TenantMember(tenant_id=t.id, user_id=owner_u.id, role="OWNER", is_active=True))
    db_session.add(TenantMember(tenant_id=t.id, user_id=cashier_u.id, role="CASHIER", is_active=True))

    cat = Category(tenant_id=t.id, name="Groceries")
    db_session.add(cat)
    db_session.flush()

    db_session.commit()

    owner_token = create_access_token(
        subject=owner_u.clerk_user_id,
        extra_claims={"email": owner_u.email, "name": owner_u.full_name}
    )
    cashier_token = create_access_token(
        subject=cashier_u.clerk_user_id,
        extra_claims={"email": cashier_u.email, "name": cashier_u.full_name}
    )

    return {
        "tenant": t,
        "owner": owner_u,
        "cashier": cashier_u,
        "category": cat,
        "owner_headers": {"Authorization": f"Bearer {owner_token}"},
        "cashier_headers": {"Authorization": f"Bearer {cashier_token}"}
    }


@pytest.fixture
def tenant_b(db_session: Session):
    """Fixture creating segregated Tenant B."""
    t = Tenant(business_name="Tenant Beta Wholesale", plan_tier="growth", status="active")
    db_session.add(t)
    db_session.flush()

    s = TenantSettings(
        tenant_id=t.id,
        currency="INR",
        tax_label="GST",
        tax_rate=18.0,
        tax_inclusive=True,
        invoice_prefix="BETA-"
    )
    db_session.add(s)
    db_session.add(InvoiceCounter(tenant_id=t.id, next_number=1))

    owner_u = User(
        clerk_user_id=f"clerk_owner_b_{uuid.uuid4().hex[:8]}",
        email=f"owner_b_{uuid.uuid4().hex[:6]}@beta.com",
        full_name="Beta Owner"
    )
    db_session.add(owner_u)
    db_session.flush()

    db_session.add(TenantMember(tenant_id=t.id, user_id=owner_u.id, role="OWNER", is_active=True))
    cat = Category(tenant_id=t.id, name="Stationery")
    db_session.add(cat)
    db_session.flush()

    db_session.commit()

    owner_token = create_access_token(
        subject=owner_u.clerk_user_id,
        extra_claims={"email": owner_u.email, "name": owner_u.full_name}
    )

    return {
        "tenant": t,
        "owner": owner_u,
        "category": cat,
        "owner_headers": {"Authorization": f"Bearer {owner_token}"}
    }
