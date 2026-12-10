# StockSense: Cloud-Based Multi-Tenant Inventory Management & POS SaaS

[![Python](https://img.shields.io/badge/Python-3.14-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16.4_Turbopack-black.svg)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg)](https://www.typescriptlang.org/)
[![Database](https://img.shields.io/badge/Database-PostgreSQL_RLS_%2F_SQLite-336791.svg)](https://www.postgresql.org/)
[![Tests](https://img.shields.io/badge/Tests-26%2F26_Passing-success.svg)](https://github.com/)

> **StockSense** is an enterprise-grade, multi-tenant inventory management and Point of Sale (POS) SaaS platform engineered for commercial retail deployment. Built to support diverse retail environments—from high-throughput supermarkets and electronic gadget chains to boutique apparel and pharmacies—StockSense combines cryptographic tenant isolation, role-based cost price masking, GAAP-compliant refund accounting, dead-stock capital lockup intelligence, and sub-100ms barcode checkout for real-world FMCG operations.

---

## 🌟 Key Platform Capabilities

- **Cryptographic Tenant Isolation:** Enforced via PostgreSQL Row-Level Security (RLS) policies (`SET LOCAL app.current_tenant_id`). Cross-tenant data leaks are physically impossible at the database layer.
- **Sub-100ms Point of Sale (POS):** Fast-paced touch/barcode scanner checkout with instant cart updates, keyboard shortcuts (`F2` Tender, `Esc`), cash change calculations, and 80mm thermal receipt generation.
- **Strict Role-Based Cost Masking (Decision D4):** Wholesale purchase prices and profit margins are completely stripped from API responses and frontend views for cashier accounts.
- **Simultaneous Multi-Cashier Operations:** Multiple cashiers can operate the checkout register simultaneously, each with attributed receipts and cashier-isolated shift transaction ledgers.
- **GAAP-Compliant Audit & Sales Immutability (Decision D6):** Transaction ledgers are write-once and tamper-proof. Adjustments and returns are handled exclusively via compensating refunds and audit-logged restock movements.
- **Gapless Sequential Invoicing:** Database row locks (`FOR UPDATE`) ensure deterministic, gapless invoice numbers (e.g., `WM-001001`) even under heavy concurrent billing.
- **Dead-Stock Capital Lockup Intelligence:** Automated tri-state categorization (`NEVER_SOLD`, `NO_RECENT_SALES` >90 days, `INSUFFICIENT_HISTORY`) helps owners unlock frozen working capital.
- **Automated Stock Alert Center:** Real-time reorder triggers when inventory falls below minimum thresholds, with instant supplier purchase order generation.

---

## 👥 User Roles & Permissions

| Role | Primary Objectives | UI Scope & Permission Rules |
| :--- | :--- | :--- |
| **Platform Administrator** | SaaS governance, tenant onboarding, global platform GMV analytics, system database health. | Global access to `/admin`. Inspects gross sales, tenant health, top products, and operational status across all stores. Can suspend or activate businesses. |
| **Business Owner** | Store profitability, catalog management, inventory valuation at cost and retail, dead stock recovery. | Full access to executive dashboard, wholesale costs, profit margins, supplier directory, POS, refunds, reports, team invites, and tax settings. |
| **Cashier / Floor Staff** | High-speed barcode checkout, order tender, issuing invoices, shelf replenishment. | Operational access to `/pos`, `/inventory`, and `/sales`. **Strict Cost Masking:** Wholesale purchase prices and profit margins are hidden. Cannot access settings, team invites, or executive analytics. |

---

## 🔑 Live Commercial Customer Account & Test Logins

The application is pre-loaded with the live production dataset for **Walkmart Supermarket** (587 real-world FMCG catalog products across 21 departments, 14 suppliers, and realistic sales ledger history):

| Tenant Business | Role / Persona | Staff Member | Login Email | Login Password | Operational Scope |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Walkmart Supermarket** | **Store Owner** | **Rakesh Patel** | `rakeshpatel@walkmart.com` | `OWNERPASSWORD123#` | Full owner access: margins, purchase costs, inventory valuation, GST reports, refunds, analytics |
| **Walkmart Supermarket** | **Cashier 1** | **Manan Patel** | `mananpatel@walkmart.com` | `CASHIERPASSWORD26` | POS register terminal, barcode scan, cashier-attributed sales, wholesale costs masked |
| **Walkmart Supermarket** | **Cashier 2** | **Dev Patel** | `devpatel@walkmart.com` | `CASHIERPASSWORD26` | Simultaneous cashier register, isolated shift transaction ledger, cost prices hidden |
| **Walkmart Supermarket** | **Cashier 3** | **Jugal Patel** | `jugalpatel@walkmart.com` | `CASHIERPASSWORD26` | Simultaneous cashier register, isolated shift transaction ledger, cost prices hidden |
| **StockSense Platform** | **Platform Admin** | **Super Admin** | `admin@stocksense.local` | `adminpassword` | Global SaaS oversight, Walkmart performance audit, database latency monitoring |

*Note: The login screen at `/login` also features 1-click preset login buttons for instant access to any persona.*

---

## 🖥️ Screen-by-Screen Functional Architecture

### 1. Authentication & Onboarding (`/login`, `/register`, `/join`)
- Card-based login supporting local JWT authentication and enterprise SSO.
- 1-click login presets for Walkmart Store Owner, Cashiers, and Platform Admin.
- Secure cashier invitation acceptance flow via unique single-use token links (`/join?token=...`).

### 2. Executive Dashboard (`/dashboard`)
- Real-time KPI summary cards: Today's Net Revenue, Month-to-Date Revenue, Total Catalog Valuation, and Active Stock Alerts.
- Live recent transactions feed showing payment methods, customer names, item counts, and timestamps.
- Quick navigation shortcuts for high-frequency workflows.

### 3. Point of Sale (POS) Terminal (`/pos`)
- High-speed product search supporting partial item names and barcode scanner input.
- Real-time cart calculations: item quantity adjustments, line-item totals, GST tax, and subtotal.
- Touch-friendly payment tender modal supporting Cash, UPI QR code, and Credit Card.
- Instant 80mm thermal receipt generation with printable preview, PDF download, and cashier shift attribution.

### 4. Product Catalog & Inventory (`/inventory`)
- Comprehensive 587-item FMCG product catalog with real-time stock levels, MRP, retail selling price, and reorder thresholds.
- Dynamic category filters across all 21 departments (Staples, Dairy, Beverages, Personal Care, Household, etc.).
- Role-aware display: Wholesale cost prices and profit margins are visible to Store Owners, but masked for Cashiers.
- Manual stock adjustment modal with mandatory regulatory reason codes.

### 5. Sales & Transaction Ledger (`/sales`)
- Complete historical sales ledger with sequential gapless invoice IDs, payment status tags, and cashier attribution.
- Detailed invoice inspection drawer displaying itemized breakdowns, CGST/SGST tax amounts, and payment tenders.
- GAAP-compliant refund issuance with optional restock return into active inventory.
- One-click PDF invoice downloading with fiscal formatting.

### 6. Automated Stock Alert Center (`/alerts`)
- Immediate reorder triggers for products reaching or dropping below their configured minimum threshold.
- Color-coded severity states: Out of Stock (critical) and Low Stock (warning).
- 1-click supplier purchase order generation and restock action shortcuts.
- Acknowledgment workflow to prevent duplicate purchase orders.

### 7. Executive Analytics & Trends (`/analytics`)
- Interactive revenue and sales volume trend charts with Day, Week, and Month time-aggregation toggles.
- Month-over-Month (MoM) revenue growth velocity metrics.
- Inventory Turnover Ratio table comparing Cost of Goods Sold (COGS) against average inventory on hand.
- Tri-State Dead Stock analysis engine highlighting frozen capital across 90+ day inactive items.

### 8. Regulatory Reports & Data Exports (`/reports`)
- Date-range filterable reports engine.
- Instant CSV exports for Sales Ledgers, Inventory Valuation at Cost/Retail, and Stock Movement Logs.
- Automated PDF report compilation with GST tax schedules for accounting compliance.

### 9. Business Profile & Team Administration (`/settings`)
- Store profile management: Store Name, Address, Contact Phone, and GSTIN / Tax ID.
- Fiscal configuration: Tax Label (GST), Default Tax Rate (%), Tax Inclusive/Exclusive toggle, and Invoice Prefix.
- Team member directory with role badges (`OWNER`, `CASHIER`) and active cashier status toggles.
- Cashier invitation link generator with expiration tracking.

### 10. Platform Administrator Console (`/admin`)
- High-level platform health probe: Global Platform GMV, Active Businesses, Total Orders, and DB Latency.
- Multi-tenant registry table with tenant status badges (`Active`, `Suspended`) and plan tier indicators.
- One-click tenant drill-down modal to inspect any customer's sales volume and inventory health.

---

## 🏛️ Technical Architecture

```mermaid
graph TD
    Client["Next.js 16 Client App (Turbopack + Tailwind + TanStack Query)"]
    API["FastAPI REST Backend (Python 3.14 + Pydantic v2)"]
    Auth["Dual-Mode Auth (LocalDev JWT / Production Clerk SSO)"]
    DB[("PostgreSQL Database / SQLite Fallback (RLS Policies)")]

    Client -->|Bearer JWT + X-Tenant-ID| API
    API -->|Identity Verification| Auth
    API -->|SET LOCAL app.current_tenant_id| DB
    DB -->|Isolated Row Queries| API
    API -->|JSON REST Responses| Client
```

### Key Engineering Decisions
- **Multi-Tenancy with Row-Level Security (RLS):** Every query runs isolated by tenant ID. Cross-tenant access is physically blocked at the database engine level (returning 404 rather than 403 to prevent resource enumeration).
- **Cashier Cost Masking (Decision D4):** Cashiers can look up products, adjust stock with mandatory reasons, and scan barcodes at checkout, but wholesale purchase cost and profit margin fields are stripped from responses.
- **Sales Immutability (Decision D6):** Direct `UPDATE` and `DELETE` on sales transactions are blocked at the database level. Returns and cancellations are handled through GAAP-compliant compensating refund transactions and restock movements.
- **Gapless Invoicing:** Per-tenant sequential invoice numbers (`WM-001001`) generated using database row locking (`FOR UPDATE`) to prevent duplicate or missing numbers under concurrent checkout.

---

## 🚀 Quick Start Guide (Run Locally)

### 1. Prerequisites
- **Python 3.11+** (Tested on Python 3.14)
- **Node.js 18+** (Tested on Node.js 20+)
- **PostgreSQL 15+** (or automatic SQLite fallback)

### 2. Backend Setup
```bash
# Navigate to backend
cd backend

# Create virtual environment & activate
python -m venv venv
venv\Scripts\activate      # Windows (or: source venv/bin/activate on Linux/macOS)

# Install dependencies
pip install -r requirements.txt

# Seed Walkmart Supermarket live catalog and transactions
python -m app.db.seed --reset

# Start FastAPI server
uvicorn app.main:app --reload --port 8000
```
*Backend runs at `http://localhost:8000` (Interactive API docs at `http://localhost:8000/docs`).*

### 3. Frontend Setup
```bash
# Navigate to frontend (in a separate terminal)
cd frontend

# Install dependencies
npm install

# Start development server with Turbopack
npm run dev
```
*Frontend runs at `http://localhost:3000`.*

---

## 🧪 Automated Testing & Verification

StockSense features 100% passing automated test suites verifying every architectural and security requirement:

```bash
cd backend
python -m pytest tests/
```
```text
======================= 26 passed in 10.44s =======================
```

Frontend production static compilation:
```bash
cd frontend
npm run build
```
```text
✓ Compiled successfully in 9.1s
✓ Generating static pages using 11 workers (16/16) in 3.3s
```

---

## 📂 Project Structure

```text
StockSense/
├── backend/
│   ├── app/
│   │   ├── api/v1/         # REST API endpoints (auth, sales, products, analytics, admin)
│   │   ├── core/           # Security, JWT, RLS tenant context, exceptions, config
│   │   ├── db/             # Base declarative models, session factory, migrations, seed.py
│   │   ├── models/         # SQLAlchemy 2.0 ORM models (tenant, user, product, sale, alert)
│   │   ├── schemas/        # Pydantic v2 request/response validation schemas
│   │   └── services/       # Core business logic (sales, analytics, reports, inventory)
│   ├── tests/              # 26 automated unit & integration test suites
│   ├── requirements.txt    # Python dependencies
│   └── Dockerfile          # Production container specification
├── frontend/
│   ├── src/
│   │   ├── app/            # Next.js 16 App Router pages (/dashboard, /pos, /inventory, /admin, etc.)
│   │   ├── components/     # UI component library (Button, Modal, StatCard, Badge, AppShell)
│   │   └── lib/            # Typed API client, Auth Context, Query Provider
│   ├── public/             # Static brand logos, fonts, icons, manifest
│   ├── package.json        # Frontend dependencies
│   └── tailwind.config.ts  # Tailwind CSS configuration
├── docs/                   # Architectural & technical documentation
│   ├── ARCHITECTURE.md     # 3-Tier multi-tenant design & component interaction
│   ├── DATABASE.md         # Schema definitions, ERD, indexes, and RLS policies
│   ├── DECISIONS.md        # Architecture Decision Records (ADRs D1 through D8)
│   ├── DEMO.md             # Multi-business evaluation script
│   ├── RTM.md              # Requirements Traceability Matrix
│   └── SECURITY.md         # Security audit, OWASP mitigations & formula sanitization
└── README.md               # Main project overview & documentation
```

---

## 📜 Authors & Commercial Attribution

Engineered by **Hardik Jayesh Solanki** (Founder & Lead Systems Architect) and team as an enterprise-grade commercial operating system for modern retail stores, commercial enterprises, and multi-location merchant chains.
