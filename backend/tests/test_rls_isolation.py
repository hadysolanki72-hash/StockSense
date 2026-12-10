"""StockSense Multi-Tenant Isolation & Row-Level Security (RLS) Test Suite (FR-18, NFR-01)."""

import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import create_access_token
from app.models.product import Product
from app.models.tenant import TenantMember


def test_cross_tenant_id_guessing_returns_404(client: TestClient, tenant_a, tenant_b):
    """TEST-RLS-01: Accessing Tenant B's resource ID using Tenant A's token returns 404 (never 403)."""
    headers_a = tenant_a["owner_headers"]
    headers_b = tenant_b["owner_headers"]
    cat_b_id = str(tenant_b["category"].id)

    # Tenant B creates a product
    p_b = client.post(
        "/api/v1/products",
        headers=headers_b,
        json={"sku": "BETA-SECRET-01", "name": "Confidential Blueprints", "category_id": cat_b_id, "unit_price": 5000.0}
    ).json()
    prod_b_id = p_b["id"]

    # Tenant A attempts to fetch Tenant B's product by ID -> returns 404
    get_try = client.get(f"/api/v1/products/{prod_b_id}", headers=headers_a)
    assert get_try.status_code == 404, "Cross-tenant resource enumeration must return 404 Not Found"

    # Tenant A attempts to modify Tenant B's product -> returns 404
    patch_try = client.patch(f"/api/v1/products/{prod_b_id}", headers=headers_a, json={"name": "Hacked Product"})
    assert patch_try.status_code == 404

    # Tenant A attempts to delete Tenant B's product -> returns 404
    del_try = client.delete(f"/api/v1/products/{prod_b_id}", headers=headers_a)
    assert del_try.status_code == 404


def test_tenant_data_invisibility_in_lists_and_searches(client: TestClient, tenant_a, tenant_b):
    """TEST-RLS-02: Search and catalog listings strictly exclude other tenant records."""
    headers_a = tenant_a["owner_headers"]
    headers_b = tenant_b["owner_headers"]

    # Tenant A product
    client.post(
        "/api/v1/products",
        headers=headers_a,
        json={"sku": "ALPHA-EXCLUSIVE", "name": "Alpha Special Blend", "category_id": str(tenant_a["category"].id), "unit_price": 100.0}
    )

    # Tenant B product with similar keyword
    client.post(
        "/api/v1/products",
        headers=headers_b,
        json={"sku": "BETA-EXCLUSIVE", "name": "Beta Special Blend", "category_id": str(tenant_b["category"].id), "unit_price": 200.0}
    )

    # Search for "Special Blend" as Tenant A
    search_a = client.get("/api/v1/products?q=Special+Blend", headers=headers_a).json()
    items_a = search_a["items"]
    assert len(items_a) == 1
    assert items_a[0]["sku"] == "ALPHA-EXCLUSIVE"

    # Search for "Special Blend" as Tenant B
    search_b = client.get("/api/v1/products?q=Special+Blend", headers=headers_b).json()
    items_b = search_b["items"]
    assert len(items_b) == 1
    assert items_b[0]["sku"] == "BETA-EXCLUSIVE"


def test_platform_admin_cannot_read_tenant_rows(client: TestClient, tenant_a, tenant_b):
    """TEST-RLS-03: Platform Administrator can only read aggregate counts and is blocked from tenant rows."""
    # Create admin token
    admin_token = create_access_token(
        subject="admin_user_01",
        extra_claims={"email": settings.PLATFORM_ADMIN_IDENTITIES[0], "name": "System Administrator"}
    )
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Admin platform health probe works
    health_resp = client.get("/api/v1/admin/platform-health", headers=admin_headers)
    assert health_resp.status_code == 200
    assert health_resp.json()["total_tenants"] >= 2

    # Admin list tenants returns aggregate numbers only
    tenants_resp = client.get("/api/v1/admin/tenants", headers=admin_headers)
    assert tenants_resp.status_code == 200
    tenants_data = tenants_resp.json()
    assert len(tenants_data) >= 2
    for t in tenants_data:
        assert "products_count" in t
        assert "sales_count" in t
        # Ensure row details (products, customer names, sales details) are absent
        assert "products" not in t
        assert "sales" not in t

    # Attempting to call regular tenant endpoints with admin token returns 403 (admin has no tenant context)
    tenant_call = client.get("/api/v1/products", headers=admin_headers)
    assert tenant_call.status_code == 403


def test_mass_assignment_tenant_injection_ignored(client: TestClient, tenant_a, tenant_b, db_session):
    """TEST-RLS-04: Submitting an alien tenant_id in request bodies is discarded or rejected."""
    headers_a = tenant_a["owner_headers"]
    alien_tenant_id = str(tenant_b["tenant"].id)

    # Attempt to inject Tenant B's tenant_id during product creation
    injected_resp = client.post(
        "/api/v1/products",
        headers=headers_a,
        json={
            "tenant_id": alien_tenant_id,  # Malicious injected field
            "sku": "INJECT-TEST-01",
            "name": "Injection Test",
            "category_id": str(tenant_a["category"].id),
            "unit_price": 50.0
        }
    )
    assert injected_resp.status_code == 201

    # Fetch product from DB directly and verify tenant_id belongs strictly to Tenant A
    created_id = injected_resp.json()["id"]
    import uuid
    prod = db_session.query(Product).filter(Product.id == uuid.UUID(created_id)).first()
    assert prod.tenant_id == tenant_a["tenant"].id
    assert prod.tenant_id != tenant_b["tenant"].id
