"""StockSense Analytics & Mathematical Formulation Tests (FR-13, FR-14, FR-15, FR-16)."""

import uuid
from datetime import date, datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.models.product import Product
from app.models.sale import SaleItem, SaleTransaction


def test_sales_trend_gap_filling(client: TestClient, tenant_a):
    """TEST-ANALYTICS-01: Verifies continuous daily series and zero-filling for days without sales."""
    owner_h = tenant_a["owner_headers"]
    today = date.today()
    from_d = today - timedelta(days=6)

    trend_resp = client.get(
        f"/api/v1/analytics/sales-trend?granularity=day&from_date={from_d.isoformat()}&to_date={today.isoformat()}",
        headers=owner_h
    )
    assert trend_resp.status_code == 200
    points = trend_resp.json()

    # Must contain exactly 7 points (6 days prior + today)
    assert len(points) == 7
    # Verify continuous date progression
    for i, pt in enumerate(points):
        expected_date = (from_d + timedelta(days=i)).isoformat()
        assert pt["bucket"] == expected_date
        assert "revenue" in pt
        assert "transaction_count" in pt


def test_revenue_comparison_zero_baseline(client: TestClient, tenant_a):
    """TEST-ANALYTICS-02: Verifies safe percentage calculation when baseline period has 0 revenue."""
    owner_h = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # Make sale today
    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "COMP-01", "name": "Compare Item", "category_id": cat_id, "unit_price": 200.0, "stock_quantity": 5}
    ).json()

    client.post(
        "/api/v1/sales",
        headers={**owner_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={"items": [{"product_id": p["id"], "quantity": 1}], "payment_method": "CASH"}
    )

    today = date.today()
    past_month_start = today - timedelta(days=60)
    past_month_end = today - timedelta(days=31)
    curr_month_start = today - timedelta(days=30)
    curr_month_end = today

    comp_resp = client.get(
        f"/api/v1/analytics/revenue-comparison?"
        f"period_a_from={past_month_start}&period_a_to={past_month_end}&"
        f"period_b_from={curr_month_start}&period_b_to={curr_month_end}",
        headers=owner_h
    )
    assert comp_resp.status_code == 200
    comp = comp_resp.json()

    # Period A has 0 revenue -> is_new must be True, change_pct must be None
    assert comp["period_a_revenue"] == 0.0
    assert comp["period_b_revenue"] > 0.0
    assert comp["is_new"] is True
    assert comp["change_pct"] is None


def test_dead_stock_tri_state_classification(client: TestClient, tenant_a, db_session: Session):
    """TEST-ANALYTICS-03: Tri-state dead stock engine:

    1. NEVER_SOLD: Product > 90 days old with 0 sales
    2. INSUFFICIENT_HISTORY: Product < 90 days old with 0 sales
    3. NO_RECENT_SALES: Product sold previously, but last sale > 90 days ago
    """
    owner_h = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)
    now = datetime.now(timezone.utc)

    # 1. NEVER_SOLD: Created 100 days ago, zero sales
    p1 = Product(
        tenant_id=tenant_a["tenant"].id,
        sku="DEAD-NEVER-01",
        name="Ancient Tea Set",
        category_id=tenant_a["category"].id,
        unit_price=300.0,
        cost_price=200.0,
        stock_quantity=5,
        reorder_threshold=2,
        is_active=True,
        created_at=now - timedelta(days=100)
    )

    # 2. INSUFFICIENT_HISTORY: Created 20 days ago, zero sales
    p2 = Product(
        tenant_id=tenant_a["tenant"].id,
        sku="NEW-ITEM-02",
        name="Freshly Launched Mug",
        category_id=tenant_a["category"].id,
        unit_price=150.0,
        cost_price=90.0,
        stock_quantity=10,
        reorder_threshold=3,
        is_active=True,
        created_at=now - timedelta(days=20)
    )

    db_session.add_all([p1, p2])
    db_session.commit()

    dead_stock_resp = client.get("/api/v1/analytics/dead-stock?days=90", headers=owner_h)
    assert dead_stock_resp.status_code == 200
    items = dead_stock_resp.json()

    # Product 1 should be categorized as NEVER_SOLD
    item1 = next((i for i in items if i["sku"] == "DEAD-NEVER-01"), None)
    assert item1 is not None
    assert item1["classification"] == "NEVER_SOLD"
    assert item1["capital_locked"] == 1000.0  # 5 units * 200 cost
    assert item1["capital_basis"] == "at_cost"

    # Product 2 should be categorized as INSUFFICIENT_HISTORY
    item2 = next((i for i in items if i["sku"] == "NEW-ITEM-02"), None)
    assert item2 is not None
    assert item2["classification"] == "INSUFFICIENT_HISTORY"
