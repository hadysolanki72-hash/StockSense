# StockSense Database Architecture & Schema Specification (DATABASE.md)

StockSense implements a normalized Third Normal Form (3NF) relational database schema on PostgreSQL 15+. Every tenant-owned table is strictly partitioned using PostgreSQL Row-Level Security (RLS).

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    TENANTS ||--o{ TENANT_MEMBERS : has
    TENANTS ||--o| TENANT_SETTINGS : configures
    TENANTS ||--o| INVOICE_COUNTERS : maintains
    TENANTS ||--o{ CATEGORIES : owns
    TENANTS ||--o{ SUPPLIERS : owns
    TENANTS ||--o{ PRODUCTS : owns
    TENANTS ||--o{ SALE_TRANSACTIONS : records
    TENANTS ||--o{ INVENTORY_MOVEMENTS : logs
    TENANTS ||--o{ STOCK_ALERTS : generates
    TENANTS ||--o{ AUDIT_LOGS : tracks

    USERS ||--o{ TENANT_MEMBERS : joins
    CATEGORIES ||--o{ PRODUCTS : categorizes
    SUPPLIERS ||--o{ PRODUCTS : supplies
    PRODUCTS ||--o{ SALE_ITEMS : includes
    PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracks
    PRODUCTS ||--o{ STOCK_ALERTS : monitors
    SALE_TRANSACTIONS ||--o{ SALE_ITEMS : contains
    SALE_TRANSACTIONS ||--o{ INVENTORY_MOVEMENTS : references
```

---

## 2. Table Specifications

### 2.1 Core Identity & Multi-Tenancy

#### `tenants`
Not tenant-scoped.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `business_name` (VARCHAR(255), NOT NULL)
- `plan_tier` (VARCHAR(50), NOT NULL, default `'free'`)
- `status` (VARCHAR(50), NOT NULL, default `'active'`, CHECK `status IN ('active', 'suspended')`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)

#### `users`
Not tenant-scoped. Identity provider mapping.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `clerk_user_id` (VARCHAR(255), UNIQUE, NOT NULL)
- `email` (VARCHAR(255), NOT NULL)
- `full_name` (VARCHAR(255), NOT NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)

#### `tenant_members`
Maps users to tenants and enforces role-based access.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `user_id` (UUID, NOT NULL, REFERENCES `users(id)` ON DELETE RESTRICT)
- `role` (VARCHAR(50), NOT NULL, CHECK `role IN ('OWNER', 'CASHIER')`)
- `is_active` (BOOLEAN, NOT NULL, default `TRUE`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- *Constraints:* `UNIQUE(tenant_id, user_id)`, `UNIQUE(user_id)` (Single-tenant per user in v1).

#### `tenant_invitations`
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE CASCADE)
- `email` (VARCHAR(255), NOT NULL)
- `role` (VARCHAR(50), NOT NULL, default `'CASHIER'`, CHECK `role = 'CASHIER'`)
- `token_hash` (VARCHAR(255), UNIQUE, NOT NULL)
- `expires_at` (TIMESTAMPTZ, NOT NULL)
- `accepted_at` (TIMESTAMPTZ, NULL)
- `created_by` (UUID, NOT NULL, REFERENCES `users(id)`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)

#### `tenant_settings`
- `tenant_id` (UUID, PK, REFERENCES `tenants(id)` ON DELETE CASCADE)
- `currency` (VARCHAR(10), NOT NULL, default `'INR'`)
- `timezone` (VARCHAR(50), NOT NULL, default `'Asia/Kolkata'`)
- `tax_label` (VARCHAR(50), NOT NULL, default `'GST'`)
- `tax_rate` (NUMERIC(5,2), NOT NULL, default `0.00`, CHECK `tax_rate >= 0`)
- `tax_inclusive` (BOOLEAN, NOT NULL, default `FALSE`)
- `invoice_prefix` (VARCHAR(20), NOT NULL, default `'INV-'`)
- `address` (TEXT, NULL)
- `phone` (VARCHAR(50), NULL)
- `gstin_or_tax_id` (VARCHAR(50), NULL)
- `low_stock_default_threshold` (INTEGER, NOT NULL, default `10`, CHECK `low_stock_default_threshold >= 0`)
- `dead_stock_days` (INTEGER, NOT NULL, default `90`, CHECK `dead_stock_days >= 1`)

---

### 2.2 Inventory Management

#### `categories`
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `name` (VARCHAR(100), NOT NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- *Constraints:* `UNIQUE(tenant_id, id)`, `UNIQUE(tenant_id, lower(name))`

#### `suppliers`
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `name` (VARCHAR(255), NOT NULL)
- `contact_name` (VARCHAR(255), NULL)
- `email` (VARCHAR(255), NULL)
- `phone` (VARCHAR(50), NULL)
- `address` (TEXT, NULL)
- `is_active` (BOOLEAN, NOT NULL, default `TRUE`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- *Constraints:* `UNIQUE(tenant_id, id)`, `UNIQUE(tenant_id, lower(name))`

#### `products`
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `sku` (VARCHAR(100), NOT NULL)
- `barcode` (VARCHAR(100), NULL)
- `name` (VARCHAR(255), NOT NULL)
- `description` (TEXT, NULL)
- `category_id` (UUID, NOT NULL)
- `supplier_id` (UUID, NULL)
- `unit_price` (NUMERIC(12,2), NOT NULL, CHECK `unit_price >= 0`)
- `cost_price` (NUMERIC(12,2), NULL, CHECK `cost_price >= 0`)
- `stock_quantity` (INTEGER, NOT NULL, default `0`, CHECK `stock_quantity >= 0`)
- `reorder_threshold` (INTEGER, NOT NULL, default `10`, CHECK `reorder_threshold >= 0`)
- `is_active` (BOOLEAN, NOT NULL, default `TRUE`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- `updated_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- *Constraints:*
  - `UNIQUE(tenant_id, sku)`
  - Partial Unique Index: `UNIQUE(tenant_id, barcode) WHERE barcode IS NOT NULL`
  - Composite Foreign Key: `FOREIGN KEY (tenant_id, category_id) REFERENCES categories(tenant_id, id) ON DELETE RESTRICT`
  - Composite Foreign Key: `FOREIGN KEY (tenant_id, supplier_id) REFERENCES suppliers(tenant_id, id) ON DELETE SET NULL`

#### `inventory_movements`
Append-only stock ledger.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `product_id` (UUID, NOT NULL, REFERENCES `products(id)` ON DELETE RESTRICT)
- `movement_type` (VARCHAR(50), NOT NULL, CHECK `movement_type IN ('SALE', 'ADJUSTMENT', 'RESTOCK', 'REFUND', 'INITIAL')`)
- `quantity_delta` (INTEGER, NOT NULL, CHECK `quantity_delta != 0`)
- `quantity_after` (INTEGER, NOT NULL, CHECK `quantity_after >= 0`)
- `reason` (TEXT, NULL)
- `reference_type` (VARCHAR(50), NULL)
- `reference_id` (UUID, NULL)
- `created_by` (UUID, NOT NULL, REFERENCES `users(id)`)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)

---

### 2.3 Sales, Invoicing & Billing

#### `invoice_counters`
- `tenant_id` (UUID, PK, REFERENCES `tenants(id)` ON DELETE CASCADE)
- `next_number` (INTEGER, NOT NULL, default `1`)

#### `sale_transactions`
Append-only financial transaction header.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `invoice_number` (VARCHAR(50), NOT NULL)
- `cashier_id` (UUID, NOT NULL, REFERENCES `users(id)`)
- `status` (VARCHAR(50), NOT NULL, default `'COMPLETED'`, CHECK `status IN ('COMPLETED', 'REFUNDED')`)
- `kind` (VARCHAR(50), NOT NULL, default `'SALE'`, CHECK `kind IN ('SALE', 'REFUND')`)
- `original_transaction_id` (UUID, NULL, REFERENCES `sale_transactions(id)`)
- `subtotal` (NUMERIC(12,2), NOT NULL, CHECK `subtotal >= 0`)
- `discount_total` (NUMERIC(12,2), NOT NULL, default `0.00`, CHECK `discount_total >= 0`)
- `tax_total` (NUMERIC(12,2), NOT NULL, default `0.00`, CHECK `tax_total >= 0`)
- `total_amount` (NUMERIC(12,2), NOT NULL, CHECK `total_amount >= 0`)
- `payment_method` (VARCHAR(50), NOT NULL, CHECK `payment_method IN ('CASH', 'CARD', 'UPI', 'OTHER')`)
- `tax_rate_snapshot` (NUMERIC(5,2), NOT NULL)
- `tax_inclusive_snapshot` (BOOLEAN, NOT NULL)
- `idempotency_key` (VARCHAR(255), NOT NULL)
- `customer_name` (VARCHAR(255), NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- *Constraints:* `UNIQUE(tenant_id, invoice_number)`, `UNIQUE(tenant_id, idempotency_key)`

#### `sale_items`
Append-only transaction line items with immutable price snapshots.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `transaction_id` (UUID, NOT NULL, REFERENCES `sale_transactions(id)` ON DELETE RESTRICT)
- `product_id` (UUID, NOT NULL, REFERENCES `products(id)` ON DELETE RESTRICT)
- `product_name_snapshot` (VARCHAR(255), NOT NULL)
- `sku_snapshot` (VARCHAR(100), NOT NULL)
- `quantity` (INTEGER, NOT NULL, CHECK `quantity > 0`)
- `unit_price_at_sale` (NUMERIC(12,2), NOT NULL, CHECK `unit_price_at_sale >= 0`)
- `unit_cost_at_sale` (NUMERIC(12,2), NULL, CHECK `unit_cost_at_sale >= 0`)
- `line_discount` (NUMERIC(12,2), NOT NULL, default `0.00`, CHECK `line_discount >= 0`)
- `line_total` (NUMERIC(12,2), NOT NULL, CHECK `line_total >= 0`)
- *Check Constraint:* `CHECK (line_total = (quantity * unit_price_at_sale) - line_discount)`

---

### 2.4 Alerts & Forensic Auditing

#### `stock_alerts`
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `product_id` (UUID, NOT NULL, REFERENCES `products(id)` ON DELETE CASCADE)
- `alert_type` (VARCHAR(50), NOT NULL, CHECK `alert_type IN ('LOW_STOCK', 'OUT_OF_STOCK')`)
- `stock_at_trigger` (INTEGER, NOT NULL)
- `triggered_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)
- `resolved_at` (TIMESTAMPTZ, NULL)
- *Constraint:* Partial unique index `UNIQUE(tenant_id, product_id, alert_type) WHERE resolved_at IS NULL`

#### `audit_logs`
Append-only regulatory and security audit log.
- `id` (UUID, PK, default `gen_random_uuid()`)
- `tenant_id` (UUID, NOT NULL, REFERENCES `tenants(id)` ON DELETE RESTRICT)
- `user_id` (UUID, NOT NULL, REFERENCES `users(id)`)
- `action` (VARCHAR(100), NOT NULL)
- `entity_type` (VARCHAR(100), NOT NULL)
- `entity_id` (UUID, NOT NULL)
- `changes` (JSONB, NOT NULL, default `'{}'::jsonb`)
- `ip_address` (VARCHAR(45), NULL)
- `created_at` (TIMESTAMPTZ, NOT NULL, default `NOW()`)

---

## 3. Database Triggers & Immutability Rules

To guarantee forensic non-repudiation and prevent data corruption, PostgreSQL triggers reject `UPDATE` and `DELETE` on immutable tables:

```sql
CREATE OR REPLACE FUNCTION enforce_immutability()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Table % is strictly append-only. UPDATE and DELETE operations are prohibited.', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_immutable_sale_transactions
BEFORE UPDATE OR DELETE ON sale_transactions
FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

CREATE TRIGGER trg_immutable_sale_items
BEFORE UPDATE OR DELETE ON sale_items
FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

CREATE TRIGGER trg_immutable_inventory_movements
BEFORE UPDATE OR DELETE ON inventory_movements
FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

CREATE TRIGGER trg_immutable_audit_logs
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION enforce_immutability();
```

---

## 4. Row-Level Security (RLS) Policy Definition

Every tenant-owned table enables and forces RLS:

```sql
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON products
FOR ALL
USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```
