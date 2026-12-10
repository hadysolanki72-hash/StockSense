# StockSense System Architecture (ARCHITECTURE.md)

StockSense is a cloud-native, multi-tenant Software-as-a-Service (SaaS) inventory management and point-of-sale platform designed for retail businesses.

---

## 1. High-Level Three-Tier Architecture

```mermaid
graph TD
    subgraph "Tier 1: Presentation (Next.js 15+ App Router)"
        A[Next.js Client Components] -->|HTTP / JSON + Bearer JWT| B[Next.js Server Shells & API Client]
        A -->|Auth / Session| Clerk[Clerk Auth Provider]
    end

    subgraph "Tier 2: Application (FastAPI Stateless Monolith)"
        C[FastAPI Router Layer] --> D[Tenant & Principal Dependency]
        D --> E[Business Service Layer]
        E --> F[Sales Service]
        E --> G[Inventory & Alert Service]
        E --> H[Analytics & Reporting Service]
        E --> I[Audit & Admin Service]
    end

    subgraph "Tier 3: Persistence (PostgreSQL 15+ / Supabase)"
        J[(Shared Database / Shared Schema)]
        K[PostgreSQL Row-Level Security]
        L[Database Triggers & Counters]
    end

    B -->|REST API Requests| C
    E -->|SQLAlchemy 2.0 ORM| J
    J --- K
    J --- L
```

### Presentation Tier
- **Framework:** Next.js (App Router), React 19, TypeScript.
- **Styling & Design System:** Tailwind CSS, custom design tokens ("Calm Ledger" palette), Radix UI primitives (`shadcn/ui`), Lucide icons, Tabular numbers for currency and SKU codes.
- **State & Data Fetching:** TanStack React Query v5 for server state caching and optimistic UI where safe (disabled for checkout); React Hook Form with Zod validation.
- **Data Visualization:** Recharts for sales trends, turnover distributions, and comparative analytics.

### Application Tier
- **Framework:** FastAPI with Python 3.14+, Pydantic v2 schemas, SQLAlchemy 2.0 ORM, and Alembic migrations.
- **Stateless Monolith:** Zero in-memory session state; horizontal scaling behind an API Gateway / Load Balancer.
- **Service-Oriented Decoupling:** Routers remain thin controllers. All business invariants, rounding rules, stock deductions, and analytics calculations reside in dedicated services under `backend/app/services/`. This architecture allows future integration of an Agentic AI Business Assistant without modifying core business logic.

### Data Tier
- **Engine:** PostgreSQL 15+ (local native or Docker, and hosted Supabase PostgreSQL).
- **Multi-Tenancy Model:** Shared-Database, Shared-Schema multi-tenancy enforced by PostgreSQL Row-Level Security (RLS) policies and transaction-local session configurations (`SET LOCAL`).
- **Data Integrity:** Strict foreign keys with composite tenant constraints `(tenant_id, id)`, decimal numeric precision for financial math (`NUMERIC(12,2)`), and database-level immutability triggers on financial and audit tables.

---

## 2. Multi-Tenant Isolation & RLS Architecture

```mermaid
sequenceDiagram
    autonumber
    participant Client as Frontend Browser
    participant API as FastAPI Gateway
    participant Dep as Tenant Context Dependency
    participant PG as PostgreSQL (RLS Engine)

    Client->>API: HTTP Request + Bearer JWT
    API->>Dep: Authenticate Principal & Extract Clerk Sub
    Dep->>PG: Query tenant_members WHERE user.clerk_user_id = sub
    PG-->>Dep: Returns (tenant_id, role, is_active)
    Dep->>PG: BEGIN TRANSACTION
    Dep->>PG: SELECT set_config('app.current_tenant_id', :tenant_id, true)
    Note over Dep,PG: Transaction-local config prevents connection pool leakage
    API->>PG: Execute Business Queries (SELECT / INSERT / UPDATE)
    Note over PG: RLS Policy enforces: tenant_id = current_setting('app.current_tenant_id')::uuid
    PG-->>API: Returns strictly tenant-scoped rows (0 rows if mismatched)
    API->>PG: COMMIT
    API-->>Client: Filtered JSON Response
```

### Defensive Isolation Layers
1. **Application Layer Scoping:** Every SQLAlchemy repository query explicitly includes `.where(Model.tenant_id == current_tenant.id)` as the first line of defense.
2. **Database Engine RLS:** The database runtime user (`stocksense_app`) does NOT own tables, does NOT possess superuser privileges, and does NOT have `BYPASSRLS`. Every tenant table enforces `FORCE ROW LEVEL SECURITY`.
3. **Transaction-Local Isolation:** Setting `app.current_tenant_id` with parameter `is_local = true` ensures that when a database connection returns to the connection pool (such as PgBouncer or SQLAlchemy QueuePool), the tenant ID is discarded, making tenant leaks between requests impossible.

---

## 3. High-Concurrency Atomic Sales Transaction Flow

```mermaid
sequenceDiagram
    autonumber
    participant Cashier as Cashier POS
    participant SalesAPI as Sales API Router
    participant Service as Sales Service
    participant DB as PostgreSQL Transaction

    Cashier->>SalesAPI: POST /api/v1/sales (Idempotency-Key: UUID)
    SalesAPI->>Service: process_sale(cart_items, payment_method, cashier_id)
    Service->>DB: Check Idempotency Key (tenant_id, idempotency_key)
    alt Key already exists
        DB-->>Service: Return existing sale transaction
        Service-->>Cashier: 200 OK (Duplicate idempotent response)
    else New Sale
        Service->>DB: BEGIN TRANSACTION
        Note over Service,DB: Lock products in deterministic ID order to avoid deadlocks
        loop For each line item
            Service->>DB: UPDATE products SET stock_quantity = stock_quantity - :qty<br/>WHERE id = :id AND tenant_id = :t AND is_active AND stock_quantity >= :qty<br/>RETURNING stock_quantity
            alt Insufficient Stock (0 rows returned)
                DB-->>Service: Insufficient inventory error
                Service->>DB: ROLLBACK
                Service-->>Cashier: 409 Conflict (Item out of stock / requested vs available)
            end
        end
        Service->>DB: SELECT next_number FROM invoice_counters WHERE tenant_id = :t FOR UPDATE
        Service->>DB: INSERT INTO sale_transactions & sale_items (with price snapshots)
        Service->>DB: INSERT INTO inventory_movements (type = 'SALE')
        Service->>DB: Trigger Stock Alerts if stock <= threshold
        Service->>DB: INSERT INTO audit_logs (action = 'CREATE_SALE')
        Service->>DB: COMMIT
        Service-->>Cashier: 201 Created (Sale data + Invoice JSON)
    end
```

---

## 4. Authentication Architecture

StockSense features dual-mode authentication:
1. **Production Mode (`AUTH_MODE=clerk`):**
   - Frontend utilizes the official `@clerk/nextjs` SDK for authentication flows (Sign Up, Sign In, Password Reset).
   - The backend validates the Clerk session JWT against Clerk's public JSON Web Key Set (JWKS), verifying signatures, expiration (`exp`), not-before (`nbf`), issuer (`iss`), and authorized party (`azp`).
   - The user's role and tenant membership are dynamically resolved from the `tenant_members` table on every request, ensuring instant revocation capability.
2. **Local Development Fallback (`AUTH_MODE=local_dev`):**
   - A standalone JWT authentication provider utilizing standard Bcrypt password hashing.
   - Operates through the identical `get_current_principal` dependency and authorization guards.
   - Enforces safeguards refusing to start if `APP_ENV=production` while in local dev mode.
