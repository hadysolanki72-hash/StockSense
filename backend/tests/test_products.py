"""StockSense Product Catalog & Stock Adjustments Test Suite (FR-04, FR-05, FR-07)."""

import pytest
from uuid import UUID
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.models.product import Product
from app.models.sale import SaleItem, SaleTransaction


def test_product_crud_and_validation(client: TestClient, tenant_a):
    """TEST-PROD-01: Product CRUD operations and input boundary validation."""
    headers = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # 1. Create Product
    create_resp = client.post(
        "/api/v1/products",
        headers=headers,
        json={
            "sku": "TEA-MASALA-100",
            "barcode": "8901112223334",
            "name": "Masala Chai 100g",
            "category_id": cat_id,
            "unit_price": 85.0,
            "cost_price": 55.0,
            "stock_quantity": 40,
            "reorder_threshold": 10
        }
    )
    assert create_resp.status_code == 201
    prod = create_resp.json()
    prod_id = prod["id"]
    assert prod["sku"] == "TEA-MASALA-100"
    assert prod["stock_quantity"] == 40
    assert prod["stock_status"] == "in_stock"

    # 2. Duplicate SKU rejected (409)
    dup_sku = client.post(
        "/api/v1/products",
        headers=headers,
        json={
            "sku": "TEA-MASALA-100",
            "name": "Different Name",
            "category_id": cat_id,
            "unit_price": 90.0
        }
    )
    assert dup_sku.status_code == 409

    # 3. Duplicate Barcode rejected (409)
    dup_barcode = client.post(
        "/api/v1/products",
        headers=headers,
        json={
            "sku": "NEW-SKU-999",
            "barcode": "8901112223334",
            "name": "Another Item",
            "category_id": cat_id,
            "unit_price": 50.0
        }
    )
    assert dup_barcode.status_code == 409

    # 4. Barcode lookup
    lookup = client.get("/api/v1/products/barcode/8901112223334", headers=headers)
    assert lookup.status_code == 200
    assert lookup.json()["id"] == prod_id

    # Missing barcode returns 404
    missing_bc = client.get("/api/v1/products/barcode/0000000000000", headers=headers)
    assert missing_bc.status_code == 404

    # 5. Negative value validation rejected (422)
    bad_price = client.post(
        "/api/v1/products",
        headers=headers,
        json={
            "sku": "BAD-PRICE-01",
            "name": "Negative Price Item",
            "category_id": cat_id,
            "unit_price": -10.0
        }
    )
    assert bad_price.status_code == 422


def test_product_deletion_vs_archival_decision_d3(client: TestClient, tenant_a, db_session: Session):
    """TEST-PROD-05: Verifies Decision D3:

    Products with NO sales can be hard deleted.
    Products WITH sales history are preserved and archived (is_active = False).
    """
    headers = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # Create Product 1 (never sold)
    p1_resp = client.post(
        "/api/v1/products",
        headers=headers,
        json={"sku": "DELETE-ME-01", "name": "Unsold Item", "category_id": cat_id, "unit_price": 50.0}
    )
    p1_id = p1_resp.json()["id"]

    # Delete Product 1 -> Hard delete succeeds
    del1 = client.delete(f"/api/v1/products/{p1_id}", headers=headers)
    assert del1.status_code == 200
    assert del1.json()["status"] == "deleted"

    # Confirm it no longer exists
    assert client.get(f"/api/v1/products/{p1_id}", headers=headers).status_code == 404

    # Create Product 2 and simulate recorded sale item
    p2_resp = client.post(
        "/api/v1/products",
        headers=headers,
        json={"sku": "ARCHIVE-ME-02", "name": "Sold Item", "category_id": cat_id, "unit_price": 75.0, "stock_quantity": 10}
    )
    p2_id = p2_resp.json()["id"]

    # Simulate sale record linking to p2
    sale = SaleTransaction(
        tenant_id=tenant_a["tenant"].id,
        invoice_number="ALPHA-9999",
        cashier_id=tenant_a["owner"].id,
        subtotal=75.0,
        total_amount=75.0,
        payment_method="CASH",
        tax_rate_snapshot=0.0,
        tax_inclusive_snapshot=False,
        idempotency_key="simulated_sale_d3"
    )
    db_session.add(sale)
    db_session.flush()

    sale_item = SaleItem(
        tenant_id=tenant_a["tenant"].id,
        transaction_id=sale.id,
        product_id=UUID(p2_id),
        product_name_snapshot="Sold Item",
        sku_snapshot="ARCHIVE-ME-02",
        quantity=1,
        unit_price_at_sale=75.0,
        line_discount=0.0,
        line_total=75.0
    )
    db_session.add(sale_item)
    db_session.commit()

    # Attempt delete on Product 2 -> Hard delete blocked, product is archived
    del2 = client.delete(f"/api/v1/products/{p2_id}", headers=headers)
    assert del2.status_code == 200
    assert del2.json()["status"] == "archived"

    # Product still exists in DB but is_active is False
    p2_view = client.get(f"/api/v1/products/{p2_id}", headers=headers)
    assert p2_view.status_code == 200
    assert p2_view.json()["is_active"] is False


def test_stock_adjustment_and_alerts(client: TestClient, tenant_a):
    """TEST-PROD-06: Stock adjustments and automated alert triggers."""
    headers = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # Product created with stock = 20, threshold = 10 (In Stock)
    p = client.post(
        "/api/v1/products",
        headers=headers,
        json={"sku": "STK-ADJ-01", "name": "Adjustable Item", "category_id": cat_id, "unit_price": 100.0, "stock_quantity": 20, "reorder_threshold": 10}
    ).json()
    p_id = p["id"]

    # Adjust stock: -12 units -> stock becomes 8 (<= 10) -> LOW_STOCK alert triggered
    adj1 = client.post(
        f"/api/v1/products/{p_id}/stock-adjustments",
        headers=headers,
        json={"quantity_delta": -12, "reason": "Damaged inventory deduction"}
    )
    assert adj1.status_code == 200
    assert adj1.json()["stock_quantity"] == 8
    assert adj1.json()["stock_status"] == "low_stock"

    # Check alert center
    alerts = client.get("/api/v1/alerts?status_filter=open", headers=headers).json()
    matching_alert = next((a for a in alerts if a["product_id"] == p_id), None)
    assert matching_alert is not None
    assert matching_alert["alert_type"] == "LOW_STOCK"

    # Restock: +10 units -> stock becomes 18 (> 10) -> Alert automatically resolved
    adj2 = client.post(
        f"/api/v1/products/{p_id}/stock-adjustments",
        headers=headers,
        json={"quantity_delta": 10, "reason": "Supplier shipment received"}
    )
    assert adj2.status_code == 200
    assert adj2.json()["stock_quantity"] == 18
    assert adj2.json()["stock_status"] == "in_stock"

    # Open alerts should no longer list this product
    alerts_after = client.get("/api/v1/alerts?status_filter=open", headers=headers).json()
    assert not any(a["product_id"] == p_id for a in alerts_after)
