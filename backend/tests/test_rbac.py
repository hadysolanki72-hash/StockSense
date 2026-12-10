"""StockSense Role-Based Access Control (RBAC) Test Suite (FR-02).

Validates every cell of the Section 5.3 Permission Matrix and verifies cashier privilege escalation blocks.
"""

import pytest
from fastapi.testclient import TestClient


def test_rbac_permission_matrix(client: TestClient, tenant_a):
    """TEST-RBAC-01: Verifies Owner permissions vs Cashier restrictions across all modules."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    # 1. Product creation: Owner allowed, Cashier forbidden (403)
    p_data = {
        "sku": "RBAC-PROD-01",
        "name": "RBAC Test Product",
        "category_id": cat_id,
        "unit_price": 100.0,
        "cost_price": 60.0,
        "stock_quantity": 20,
        "reorder_threshold": 5
    }
    cashier_create = client.post("/api/v1/products", headers=cashier_h, json=p_data)
    assert cashier_create.status_code == 403, "Cashier must be forbidden from creating products"

    owner_create = client.post("/api/v1/products", headers=owner_h, json=p_data)
    assert owner_create.status_code == 201
    prod_id = owner_create.json()["id"]

    # 2. Product cost masking (Decision D4):
    # Owner sees cost_price; Cashier does not
    owner_view = client.get(f"/api/v1/products/{prod_id}", headers=owner_h)
    assert owner_view.status_code == 200
    assert owner_view.json()["cost_price"] == 60.0

    cashier_view = client.get(f"/api/v1/products/{prod_id}", headers=cashier_h)
    assert cashier_view.status_code == 200
    assert "cost_price" not in cashier_view.json() or cashier_view.json().get("cost_price") is None

    # 3. Stock Adjustment: Owner allowed, Cashier forbidden
    adj_data = {"quantity_delta": 5, "reason": "Restock shipment"}
    assert client.post(f"/api/v1/products/{prod_id}/stock-adjustments", headers=cashier_h, json=adj_data).status_code == 403
    assert client.post(f"/api/v1/products/{prod_id}/stock-adjustments", headers=owner_h, json=adj_data).status_code == 200

    # 4. Categories: Read allowed for both; Write forbidden for Cashier
    assert client.get("/api/v1/categories", headers=cashier_h).status_code == 200
    assert client.post("/api/v1/categories", headers=cashier_h, json={"name": "Hacked"}).status_code == 403
    assert client.post("/api/v1/categories", headers=owner_h, json={"name": "Valid Cat"}).status_code == 201

    # 5. Suppliers: Read allowed for both; Write forbidden for Cashier
    assert client.get("/api/v1/suppliers", headers=cashier_h).status_code == 200
    assert client.post("/api/v1/suppliers", headers=cashier_h, json={"name": "Supplier Bad"}).status_code == 403
    assert client.post("/api/v1/suppliers", headers=owner_h, json={"name": "Supplier Good"}).status_code == 201

    # 6. Dashboard, Analytics, Reports: Cashier forbidden (403)
    assert client.get("/api/v1/dashboard/summary", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/dashboard/summary", headers=owner_h).status_code == 200

    assert client.get("/api/v1/analytics/sales-trend", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/analytics/sales-trend", headers=owner_h).status_code == 200

    assert client.get("/api/v1/analytics/dead-stock", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/analytics/dead-stock", headers=owner_h).status_code == 200

    assert client.get("/api/v1/reports/inventory.csv", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/reports/inventory.csv", headers=owner_h).status_code == 200

    # 7. Stock Alerts: Cashier forbidden
    assert client.get("/api/v1/alerts", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/alerts", headers=owner_h).status_code == 200

    # 8. Business Settings & Audit Logs: Cashier forbidden
    assert client.get("/api/v1/business/settings", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/business/settings", headers=owner_h).status_code == 200

    assert client.get("/api/v1/audit-logs", headers=cashier_h).status_code == 403
    assert client.get("/api/v1/audit-logs", headers=owner_h).status_code == 200


def test_cashier_privilege_escalation_blocked(client: TestClient, tenant_a):
    """TEST-RBAC-02: Cashier cannot invite other users, alter roles, or promote self."""
    cashier_h = tenant_a["cashier_headers"]

    # Cashier cannot invite users
    invite_try = client.post(
        "/api/v1/cashiers",
        headers=cashier_h,
        json={"email": "attacker@alpha.com", "full_name": "Attacker"}
    )
    assert invite_try.status_code == 403

    # Cashier cannot modify members
    cashier_member_id = str(tenant_a["cashier"].id)
    patch_try = client.patch(
        f"/api/v1/cashiers/{cashier_member_id}",
        headers=cashier_h,
        json={"full_name": "Promoted Me"}
    )
    assert patch_try.status_code == 403
