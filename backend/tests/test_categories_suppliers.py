"""StockSense Category and Supplier Relationship Tests (FR-08)."""

import pytest
from fastapi.testclient import TestClient


def test_category_crud_and_blocked_delete(client: TestClient, tenant_a):
    """TEST-CAT-01: Category lifecycle and blocked delete with linked products."""
    headers = tenant_a["owner_headers"]

    # Create category
    r = client.post("/api/v1/categories", headers=headers, json={"name": "Fresh Dairy"})
    assert r.status_code == 201
    cat_id = r.json()["id"]

    # Duplicate name rejected
    dup = client.post("/api/v1/categories", headers=headers, json={"name": "fresh dairy"})
    assert dup.status_code == 409

    # Create product linked to this category
    p = client.post(
        "/api/v1/products",
        headers=headers,
        json={"sku": "DAIRY-01", "name": "Curd 500g", "category_id": cat_id, "unit_price": 40.0}
    )
    assert p.status_code == 201

    # Attempt to delete category -> blocked (409)
    del_blocked = client.delete(f"/api/v1/categories/{cat_id}", headers=headers)
    assert del_blocked.status_code == 409
    assert "assigned" in del_blocked.json()["error"]["message"]


def test_supplier_crud_and_blocked_delete(client: TestClient, tenant_a):
    """TEST-SUPP-01: Supplier lifecycle and blocked delete with linked products."""
    headers = tenant_a["owner_headers"]
    cat_id = str(tenant_a["category"].id)

    # Create supplier
    r = client.post(
        "/api/v1/suppliers",
        headers=headers,
        json={
            "name": "Tata Consumer Products",
            "contact_name": "Suresh Rao",
            "email": "suresh@tata.com",
            "phone": "+91 9988776655"
        }
    )
    assert r.status_code == 201
    sup_id = r.json()["id"]

    # Duplicate supplier name rejected
    dup = client.post("/api/v1/suppliers", headers=headers, json={"name": "tata consumer products"})
    assert dup.status_code == 409

    # Link product to supplier
    p = client.post(
        "/api/v1/products",
        headers=headers,
        json={"sku": "TATA-TEA-01", "name": "Tata Gold Tea", "category_id": cat_id, "supplier_id": sup_id, "unit_price": 120.0}
    )
    assert p.status_code == 201

    # Attempt delete supplier -> blocked (409)
    del_blocked = client.delete(f"/api/v1/suppliers/{sup_id}", headers=headers)
    assert del_blocked.status_code == 409
