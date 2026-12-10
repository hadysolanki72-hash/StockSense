# StockSense Architectural Decisions Log (DECISIONS.md)

This document formally records all design decisions, reconciliations, and trade-offs between the IEEE Case Study, Presentation Deck (PPT), and real-world SaaS engineering best practices.

---

### D1: Domain Classes Count (7 vs 8)
- **Context:** The PPT overview states "7 core domain classes", but the detailed specification lists 8 distinct domain entities.
- **Decision:** Implement all 8 domain classes: `Tenant`, `User`, `Product`, `Category`, `Supplier`, `SaleTransaction`, `SaleItem`, and `StockAlert`.
- **Rationale:** Omitting any entity (e.g., SaleItem or StockAlert) breaks 3NF database normalization, transactional integrity, or the automated low-stock alert engine.

### D2: Module Nomenclature (6 vs 7)
- **Context:** The slide deck groups "Reporting and Multi-Tenancy" under a single header, counting 6 modules, whereas Table IV in the specification outlines 7 distinct functional modules.
- **Decision:** Adopt the 7 module labels from Table IV: Authentication & Access, Tenant Management, Inventory Management, Sales & Billing, Alert Center, Analytics & Reporting, and Audit & Compliance.
- **Rationale:** Clear domain separation in code (`services/` and `api/v1/`) and UI navigation.

### D3: Product Deletion vs Historical Immutability (FR-04)
- **Context:** FR-04 specifies "delete product", yet SaaS financial auditability demands permanent sales history without broken foreign keys.
- **Decision:** Dual deletion model:
  1. Products with **zero sales history** can be hard-deleted.
  2. Products with **any linked sale item** cannot be deleted. Instead, they are archived (`is_active = false`), removing them from POS searches and standard inventory views while preserving invoice line integrity.
- **Rationale:** Guarantees referential integrity without storing orphaned sales snapshots.

### D4: Cashier Inventory Visibility ("Assigned Inventory" - FR-05)
- **Context:** FR-05 and the Cashier persona state cashiers "view assigned inventory", but assignment boundaries were unspecified.
- **Decision:** Cashiers have read-only visibility into all active products within their tenant. However, sensitive financial metrics—specifically `cost_price` and supplier cost structures—are strictly filtered out from Cashier API responses.
- **Rationale:** Cashiers must look up prices and stock at checkout, but should not see wholesale costs or company margins.

### D5: Sales History Scoping (FR-10 vs FR-11)
- **Context:** FR-10 restricts full sales history to the Owner, but Cashiers require access to print/reprint invoices for transactions they process.
- **Decision:** Owners have full tenant-wide sales history, refund capabilities, and financial analytics. Cashiers have access exclusively to transactions they personally recorded (`cashier_id = current_user.id`), with no refund permissions or analytics dashboards.
- **Rationale:** Enforces least-privilege role separation while maintaining operational viability at checkout counters.

### D6: Sales Immutability and Corrections (Table VI)
- **Context:** Traditional void/edit functions conflict with immutable financial audit trails.
- **Decision:** Rows in `sale_transactions` and `sale_items` are immutable; database triggers reject `UPDATE` and `DELETE` queries. Corrections and voids are implemented as new compensating records (`kind = 'REFUND'`) referencing the parent transaction. "Voided" status is dynamically computed from linked full refunds.
- **Rationale:** Complies with standard accounting standards (GAAP/IFRS) and forensic auditability.

### D7: Tenant Lifecycle and Foreign Key Cascades
- **Context:** Table VI suggested cascading tenant deletion to users and related records.
- **Decision:** Tenants are suspended (`status = 'suspended'`), never hard-deleted via the application. Foreign keys from financial and audit tables use `ON DELETE RESTRICT`.
- **Rationale:** Prevents catastrophic accidental data loss and preserves non-repudiation audit trails.

### D8: Authentication Token Verification vs Tenant Membership (JWT Claims)
- **Context:** Storing `tenant_id` and `role` inside client JWT claims causes security risks when permissions are revoked mid-session.
- **Decision:** The backend verifies JWT authenticity (signature, expiration, issuer) and extracts the immutable identity identifier (`sub` / Clerk User ID). Tenant scoping and active role resolution are performed directly against the authoritative `tenant_members` table on each request.
- **Rationale:** Revoking a cashier or suspending a tenant takes effect immediately upon the next HTTP request, rather than waiting for JWT expiration.

### D9: Non-Functional Target Verification & Deployment Scope
- **Context:** Spec documents name Kubernetes, multi-region CDN, 99.9% uptime, and 1,000 concurrent users.
- **Decision:** Deliver production-ready Dockerfiles, `docker-compose.yml`, and GitHub Actions CI pipelines with clear deployment guides. Architectural targets are treated as formal design objectives, and any unmeasured metric is explicitly documented as such.
- **Rationale:** Academic honesty and transparency; no simulated or unsubstantiated claims.

### D10: Revenue, Cost, and Profit Margins
- **Context:** The initial specification lacked wholesale cost tracking, preventing true profitability metrics.
- **Decision:** Introduce an optional `cost_price` column on products. Gross profit and margin are computed and displayed only when cost data is present. Revenue is strictly defined as net billings after discounts, without misleadingly labelling top-line turnover as profit.
- **Rationale:** Financial precision and meaningful business intelligence.

### D11: Localization, Currency, and Tax
- **Context:** Target deployment market is retail in India (Indian retail supermarket context).
- **Decision:** Default currency is INR (`₹`) with Indian numbering formatting (`en-IN`), configurable per tenant. Tax settings are tenant-scoped: configurable tax label (e.g., "GST"), rate percentage (default 0%), and inclusive vs. exclusive price calculation modes.
- **Rationale:** Supports regional tax compliance (GST) while remaining extensible for international tenants.

### D12: Product Search API Contract
- **Context:** Sequence diagrams specify `GET /api/v1/products?q=`.
- **Decision:** Maintain this exact endpoint and query parameter signature across catalog and POS search interactions.
- **Rationale:** Direct fidelity to design artifacts.

### D13: Low-Stock Threshold Semantics
- **Context:** Ambiguity between `<` vs `<=` for threshold triggers.
- **Decision:** Defined as `stock_quantity <= reorder_threshold`. `stock_quantity = 0` triggers an `OUT_OF_STOCK` alert, while `1 <= stock_quantity <= reorder_threshold` triggers `LOW_STOCK`.
- **Rationale:** Prevents inventory runouts before restock purchase orders can be fulfilled.

### D14: Dead Stock Inactivity Windows
- **Context:** Specifying stale merchandise criteria.
- **Decision:** Default dead stock analysis window is set to 90 days (configurable per tenant and per query), categorizing products into `NEVER_SOLD`, `NO_RECENT_SALES`, and `INSUFFICIENT_HISTORY`.
- **Rationale:** Prevents new inventory from being prematurely penalized as dead stock.
