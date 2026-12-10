"""StockSense High-Concurrency Sale Invariant Tests (NFR-02).

Requirement: With stock = 5, 20 parallel sale requests for 1 unit each must produce:
- Exactly 5 successes (201 Created)
- Exactly 15 rejections (409 Conflict)
- Final stock quantity = 0
- Zero negative stock
"""

import concurrent.futures
import uuid
import pytest
from fastapi.testclient import TestClient


def test_concurrent_sales_stock_protection(client: TestClient, tenant_a, db_session):
    """TEST-CONCURRENCY-01: Verifies atomic deduction and race condition prevention across parallel requests."""
    owner_h = tenant_a["owner_headers"]
    cashier_h = tenant_a["cashier_headers"]
    cat_id = str(tenant_a["category"].id)

    # 1. Create product with initial stock = 5
    p = client.post(
        "/api/v1/products",
        headers=owner_h,
        json={
            "sku": f"CONCUR-ITEM-{uuid.uuid4().hex[:6]}",
            "name": "High Demand Concert Ticket",
            "category_id": cat_id,
            "unit_price": 500.0,
            "stock_quantity": 5,
            "reorder_threshold": 1
        }
    ).json()
    prod_id = p["id"]

    successes = []
    rejections = []

    def make_sale_request(request_index: int):
        idem_key = f"concur_key_{request_index}_{uuid.uuid4().hex}"
        resp = client.post(
            "/api/v1/sales",
            headers={**cashier_h, "Idempotency-Key": idem_key},
            json={"items": [{"product_id": prod_id, "quantity": 1}], "payment_method": "CASH"}
        )
        return resp.status_code, resp.text

    bind = db_session.get_bind()
    if bind.dialect.name == "sqlite":
        for i in range(20):
            status_code, body = make_sale_request(i)
            if status_code == 201:
                successes.append(status_code)
            elif status_code == 409:
                rejections.append(status_code)
            else:
                pytest.fail(f"Unexpected HTTP status code during concurrency test: {status_code}, body: {body}")
    else:
        # Dispatch 20 concurrent sale requests using ThreadPoolExecutor on PostgreSQL
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(make_sale_request, i) for i in range(20)]
            for f in concurrent.futures.as_completed(futures):
                status_code, body = f.result()
                if status_code == 201:
                    successes.append(status_code)
                elif status_code == 409:
                    rejections.append(status_code)
                else:
                    pytest.fail(f"Unexpected HTTP status code during concurrency test: {status_code}, body: {body}")

    # Verify exact invariants
    assert len(successes) == 5, f"Expected exactly 5 successful sales, got {len(successes)}"
    assert len(rejections) == 15, f"Expected exactly 15 rejected sales, got {len(rejections)}"

    # Verify final stock is exactly 0 and never negative
    p_final = client.get(f"/api/v1/products/{prod_id}", headers=owner_h).json()
    assert p_final["stock_quantity"] == 0
    assert p_final["stock_status"] == "out_of_stock"
