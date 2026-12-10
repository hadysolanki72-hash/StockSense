"""StockSense Sales, Invoicing & Idempotency Test Suite (FR-09, FR-10, FR-11)."""

import uuid
import pytest
from fastapi.testclient import TestClient


def test_successful_sale_and_gapless_invoice(client: TestClient, tenant_a):
    """TEST-SALE-01: Creates sale, verifies tax, stock decrements, and gapless invoice number."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    # Create product with 20 units @ ₹100.00
    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "SALE-PROD-01", "name": "Sale Item 1", "category_id": cat_id, "unit_price": 100.0, "stock_quantity": 20}
    ).json()
    p_id = p["id"]

    # Cashier performs sale of 2 units with ₹10 line discount
    idempotency_key = f"key_{uuid.uuid4().hex}"
    sale_resp = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": idempotency_key},
        json={
            "items": [{"product_id": p_id, "quantity": 2, "line_discount": 10.0}],
            "payment_method": "UPI",
            "customer_name": "Vikram Seth"
        }
    )
    assert sale_resp.status_code == 201
    sale = sale_resp.json()
    assert sale["invoice_number"] == "ALPHA-000001"
    assert sale["subtotal"] == 200.0  # 2 * 100
    assert sale["discount_total"] == 10.0
    # Net after discount = 190.0. Tax = 5% of 190 = 9.50. Total = 199.50
    assert sale["tax_total"] == 9.50
    assert sale["total_amount"] == 199.50

    # Verify inventory was decremented to 18
    p_after = client.get(f"/api/v1/products/{p_id}", headers=owner_h).json()
    assert p_after["stock_quantity"] == 18

    # Second sale should produce gapless invoice ALPHA-000002
    sale2_resp = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={
            "items": [{"product_id": p_id, "quantity": 1}],
            "payment_method": "CASH"
        }
    )
    assert sale2_resp.status_code == 201
    assert sale2_resp.json()["invoice_number"] == "ALPHA-000002"


def test_insufficient_stock_rollback(client: TestClient, tenant_a):
    """TEST-SALE-02: Sale requesting more units than available is rejected with 409 and zero state change."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "LIMITED-01", "name": "Limited Item", "category_id": cat_id, "unit_price": 50.0, "stock_quantity": 3}
    ).json()
    p_id = p["id"]

    # Request 4 units when only 3 exist
    fail_sale = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={"items": [{"product_id": p_id, "quantity": 4}], "payment_method": "CASH"}
    )
    assert fail_sale.status_code == 409
    assert "Insufficient stock" in fail_sale.json()["error"]["message"]

    # Verify stock remains completely untouched at 3
    p_after = client.get(f"/api/v1/products/{p_id}", headers=owner_h).json()
    assert p_after["stock_quantity"] == 3


def test_idempotency_key_deduplication(client: TestClient, tenant_a):
    """TEST-SALE-03: Submitting identical idempotency key returns exact same sale without double-deduction."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "IDEM-01", "name": "Idempotent Item", "category_id": cat_id, "unit_price": 60.0, "stock_quantity": 10}
    ).json()
    p_id = p["id"]

    same_key = f"unique_key_{uuid.uuid4().hex}"

    # First request
    r1 = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": same_key},
        json={"items": [{"product_id": p_id, "quantity": 2}], "payment_method": "CARD"}
    )
    assert r1.status_code == 201
    sale_id = r1.json()["id"]

    # Second request with SAME idempotency key
    r2 = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": same_key},
        json={"items": [{"product_id": p_id, "quantity": 2}], "payment_method": "CARD"}
    )
    assert r2.status_code in (200, 201)
    assert r2.json()["id"] == sale_id

    # Stock must have decremented only ONCE (10 - 2 = 8, NOT 6)
    p_after = client.get(f"/api/v1/products/{p_id}", headers=owner_h).json()
    assert p_after["stock_quantity"] == 8


def test_historical_price_preservation(client: TestClient, tenant_a):
    """TEST-SALE-04: Changing product catalog price does NOT alter unit_price_at_sale on past sales."""
    owner_h = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # Create product at ₹100
    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "HIST-01", "name": "Price Change Item", "category_id": cat_id, "unit_price": 100.0, "stock_quantity": 10}
    ).json()
    p_id = p["id"]

    # Record sale at ₹100
    sale = client.post(
        "/api/v1/sales",
        headers={**owner_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={"items": [{"product_id": p_id, "quantity": 1}], "payment_method": "CASH"}
    ).json()
    sale_id = sale["id"]
    assert sale["items"][0]["unit_price_at_sale"] == 100.0

    # Owner increases catalog price to ₹250
    client.patch(f"/api/v1/products/{p_id}", headers=owner_h, json={"unit_price": 250.0})

    # Retrieve past sale: unit_price_at_sale MUST remain ₹100.00
    past_sale = client.get(f"/api/v1/sales/{sale_id}", headers=owner_h).json()
    assert past_sale["items"][0]["unit_price_at_sale"] == 100.0
    assert past_sale["subtotal"] == 100.0


def test_invoice_json_and_pdf(client: TestClient, tenant_a):
    """TEST-SALE-05: Validates invoice JSON view and PDF generation."""
    owner_h = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "INV-TEST-01", "name": "Invoice Item", "category_id": cat_id, "unit_price": 50.0, "stock_quantity": 5}
    ).json()

    sale = client.post(
        "/api/v1/sales",
        headers={**owner_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={"items": [{"product_id": p["id"], "quantity": 1}], "payment_method": "UPI", "customer_name": "Test Customer"}
    ).json()
    sale_id = sale["id"]

    # JSON Invoice view
    inv_json = client.get(f"/api/v1/sales/{sale_id}/invoice", headers=owner_h)
    assert inv_json.status_code == 200
    inv = inv_json.json()
    assert inv["customer_name"] == "Test Customer"
    assert "Payment is recorded only" in inv["footer_note"]

    # PDF binary view
    inv_pdf = client.get(f"/api/v1/sales/{sale_id}/invoice.pdf", headers=owner_h)
    assert inv_pdf.status_code == 200
    assert inv_pdf.headers["content-type"] == "application/pdf"
    assert len(inv_pdf.content) > 500  # Valid PDF binary length
