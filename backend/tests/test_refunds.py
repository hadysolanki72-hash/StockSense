"""StockSense Refunds & Credit Notes Test Suite (Section 7.4)."""

import uuid
import pytest
from fastapi.testclient import TestClient


def test_refund_workflow_and_restock(client: TestClient, tenant_a):
    """TEST-REFUND-01: Refund issuance, stock restoration, and quantity limits."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    # Product with initial stock 10
    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={"sku": "REF-01", "name": "Refundable Item", "category_id": cat_id, "unit_price": 50.0, "stock_quantity": 10}
    ).json()
    p_id = p["id"]

    # Sell 4 units -> Stock becomes 6
    sale = client.post(
        "/api/v1/sales",
        headers={**cashier_h, "Idempotency-Key": f"key_{uuid.uuid4().hex}"},
        json={"items": [{"product_id": p_id, "quantity": 4}], "payment_method": "CASH"}
    ).json()
    sale_id = sale["id"]
    item_id = sale["items"][0]["id"]

    # Cashier attempt to refund -> Forbidden (403)
    cashier_refund = client.post(
        f"/api/v1/sales/{sale_id}/refund",
        headers=cashier_h,
        json={"lines": [{"sale_item_id": item_id, "quantity": 1}], "reason": "Customer changed mind"}
    )
    assert cashier_refund.status_code == 403

    # Attempt to refund 5 units (more than 4 sold) -> Blocked (409)
    over_refund = client.post(
        f"/api/v1/sales/{sale_id}/refund",
        headers=owner_h,
        json={"lines": [{"sale_item_id": item_id, "quantity": 5}], "reason": "Test over-refund"}
    )
    assert over_refund.status_code == 409

    # Owner refunds 2 units with restock=True -> Stock should increase to 8
    refund1 = client.post(
        f"/api/v1/sales/{sale_id}/refund",
        headers=owner_h,
        json={"lines": [{"sale_item_id": item_id, "quantity": 2}], "reason": "Defective piece", "restock": True}
    )
    assert refund1.status_code == 201
    assert refund1.json()["kind"] == "REFUND"
    assert refund1.json()["invoice_number"].startswith("CN-")

    # Verify stock restored to 8
    p_after1 = client.get(f"/api/v1/products/{p_id}", headers=owner_h).json()
    assert p_after1["stock_quantity"] == 8

    # Refund remaining 2 units with restock=False -> Stock stays 8
    refund2 = client.post(
        f"/api/v1/sales/{sale_id}/refund",
        headers=owner_h,
        json={"lines": [{"sale_item_id": item_id, "quantity": 2}], "reason": "No restock test", "restock": False}
    )
    assert refund2.status_code == 201

    p_after2 = client.get(f"/api/v1/products/{p_id}", headers=owner_h).json()
    assert p_after2["stock_quantity"] == 8

    # Any further refund attempt fails because all 4 units have been refunded
    fail_more = client.post(
        f"/api/v1/sales/{sale_id}/refund",
        headers=owner_h,
        json={"lines": [{"sale_item_id": item_id, "quantity": 1}], "reason": "Extra refund"}
    )
    assert fail_more.status_code == 409
