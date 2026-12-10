# StockSense Testing & Verification Guide (TESTING.md)

StockSense enforces automated test suites validating business rules, database-level Row-Level Security (RLS), high-concurrency race conditions, and forensic audit immutability.

---

## 1. Test Architecture & Safeguards

- **Backend Test Runner:** `pytest` with `pytest-cov` and `httpx.AsyncClient` / `TestClient`.
- **Database Safety Guard:** Tests strictly execute against an isolated test database whose name ends with `_test` (e.g., `stocksense_test`). The test runner explicitly refuses to execute if pointed at a production or development database string.
- **Transaction Rollbacks & Truncation:** Each test runs inside an isolated database transaction that rolls back at completion, ensuring clean test state and deterministic test execution order.
- **Cryptographic Test Auth:** In tests, authentication tokens are signed with a deterministic in-memory test RSA key pair and verified against the identical JWKS validation logic used in production.

---

## 2. Key Test Suites

### 2.1 Multi-Tenant Row-Level Security (`tests/test_rls_isolation.py`)
- **Tenant A vs Tenant B Isolation:** Verifies that a connection set to Tenant A's context cannot `SELECT`, `INSERT`, `UPDATE`, or `DELETE` any row belonging to Tenant B.
- **Zero-Context Invisibility:** Verifies that executing queries without establishing `app.current_tenant_id` returns exactly 0 rows (never all rows).
- **Cross-Tenant ID Guessing:** Verifies that attempting to read or mutate another tenant's product, sale, supplier, or invoice ID via API routes returns `404 Not Found` (never 403, preventing resource enumeration).
- **Pooled Connection Leak Guard:** Verifies that opening a subsequent transaction on a reused pooled connection has an empty tenant setting, proving `SET LOCAL` / transaction-local isolation.
- **Admin Row Invisibility:** Confirms that the `PLATFORM_ADMIN` role cannot `SELECT` underlying products, customers, or sales items, and can only retrieve system aggregate counts via `SECURITY DEFINER` procedures.

### 2.2 Concurrency & Race Conditions (`tests/test_concurrency.py`)
- **Parallel Cart Checkouts:** With an initial stock of 5 units for a product, 20 concurrent sale requests are fired simultaneously across separate database connections.
- **Strict Invariant Verification:** Exactly 5 transactions succeed (201 Created), exactly 15 transactions are rejected (409 Conflict), the final inventory quantity is verified to be exactly 0, and no negative inventory ever occurs.

### 2.3 Financial Immutability Triggers (`tests/test_immutability.py`)
- Tests direct SQL execution of `UPDATE sale_transactions` and `DELETE sale_transactions`.
- Confirms the database trigger aborts the operation with an unbypassable PostgreSQL exception:
  `Table sale_transactions is strictly append-only. UPDATE and DELETE operations are prohibited.`
- Validates identical trigger protections on `sale_items`, `inventory_movements`, and `audit_logs`.

### 2.4 Gapless Sequential Invoicing & Idempotency (`tests/test_sales.py`)
- Tests `POST /api/v1/sales` with duplicate `Idempotency-Key` headers: verifies identical response returned without double-charging or double-decrementing stock.
- Validates gapless invoice sequence numbers (`INV-000001`, `INV-000002`) generated under row-level locks on `invoice_counters`.

### 2.5 Analytics & BI Mathematical Correctness (`tests/test_analytics.py`)
- Validates hand-computed fixture scenarios:
  - Inventory turnover under cost-basis and units-basis fallbacks.
  - Dead stock tri-state categorization (`NEVER_SOLD`, `NO_RECENT_SALES`, `INSUFFICIENT_HISTORY`).
  - Zero-baseline revenue comparison (ensures `is_new = true` and `change_pct = null` when Baseline Revenue is 0).

---

## 3. Running Test Suites

### Run All Backend Tests with Coverage Report
```bash
pytest backend/tests -v --cov=backend/app --cov-report=term-missing
```

### Run Concurrency Suite Only
```bash
pytest backend/tests/test_concurrency.py -v -s
```

### Run RLS Multi-Tenant Suite Only
```bash
pytest backend/tests/test_rls_isolation.py -v
```

### Run Frontend Component Tests
```bash
cd frontend
npm test
```

### Run Playwright End-to-End Tests
```bash
cd frontend
npx playwright test
```
