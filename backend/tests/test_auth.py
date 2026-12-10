"""StockSense Authentication & Onboarding Test Suite (FR-01)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.security import create_access_token
from app.models.tenant import TenantMember
from app.models.user import User


def test_register_and_login_local_dev(client: TestClient):
    """TEST-AUTH-01: User registration and login flow in local dev mode."""
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "freshuser@example.com",
            "password": "SecurePassword123!",
            "full_name": "Fresh User"
        }
    )
    assert reg_resp.status_code == 201
    reg_data = reg_resp.json()
    assert "access_token" in reg_data
    assert reg_data["user"]["email"] == "freshuser@example.com"

    # Login with credentials
    login_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": "freshuser@example.com",
            "password": "SecurePassword123!"
        }
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()

    # Wrong password fails with 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={
            "email": "freshuser@example.com",
            "password": "WrongPassword!"
        }
    )
    assert bad_login.status_code == 401


def test_onboard_business_flow(client: TestClient, db_session: Session):
    """TEST-AUTH-02: New user onboards a business and becomes OWNER."""
    # Register user
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": "businessowner@example.com", "password": "Password123!", "full_name": "Store Founder"}
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # /me before onboarding shows no tenant
    me_before = client.get("/api/v1/me", headers=headers)
    assert me_before.status_code == 200
    assert me_before.json()["tenant"] is None
    assert me_before.json()["role"] is None

    # Call /onboarding/business
    onboard_resp = client.post(
        "/api/v1/onboarding/business",
        headers=headers,
        json={
            "business_name": "Apex Electronics",
            "currency": "INR",
            "tax_label": "GST",
            "tax_rate": 18.0,
            "tax_inclusive": False
        }
    )
    assert onboard_resp.status_code == 201
    assert onboard_resp.json()["business_name"] == "Apex Electronics"
    assert onboard_resp.json()["role"] == "OWNER"

    # /me after onboarding shows tenant and role
    me_after = client.get("/api/v1/me", headers=headers)
    assert me_after.status_code == 200
    assert me_after.json()["tenant"]["business_name"] == "Apex Electronics"
    assert me_after.json()["role"] == "OWNER"
    assert me_after.json()["settings"]["currency"] == "INR"


def test_cashier_invitation_and_acceptance(client: TestClient, tenant_a):
    """TEST-AUTH-03: Owner invites cashier; cashier accepts token."""
    owner_headers = tenant_a["owner_headers"]

    # Owner invites cashier
    invite_resp = client.post(
        "/api/v1/cashiers",
        headers=owner_headers,
        json={"email": "newcashier@alpha.com", "full_name": "New Cashier"}
    )
    assert invite_resp.status_code == 201
    invite_data = invite_resp.json()
    invite_link = invite_data["invitation_link"]
    token = invite_link.split("token=")[1]

    # Cashier registers new account
    reg_cashier = client.post(
        "/api/v1/auth/register",
        json={"email": "newcashier@alpha.com", "password": "CashierPass123!", "full_name": "New Cashier"}
    )
    cashier_headers = {"Authorization": f"Bearer {reg_cashier.json()['access_token']}"}

    # Cashier accepts invitation
    accept_resp = client.post(
        "/api/v1/onboarding/accept-invitation",
        headers=cashier_headers,
        json={"token": token}
    )
    assert accept_resp.status_code == 200
    assert accept_resp.json()["role"] == "CASHIER"

    # Verify cashier profile
    me_resp = client.get("/api/v1/me", headers=cashier_headers)
    assert me_resp.json()["role"] == "CASHIER"
    assert me_resp.json()["tenant"]["id"] == str(tenant_a["tenant"].id)


def test_invalid_and_expired_tokens(client: TestClient):
    """TEST-AUTH-04: Malformed and bad bearer tokens rejected."""
    # No header
    r1 = client.get("/api/v1/me")
    assert r1.status_code == 401

    # Malformed header
    r2 = client.get("/api/v1/me", headers={"Authorization": "Bearer bad_token_string"})
    assert r2.status_code == 401
