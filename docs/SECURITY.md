# StockSense Security & Compliance Architecture (SECURITY.md)

This document provides a realistic, honest accounting of StockSense's security posture, threat model, and regulatory controls.

---

## 1. What Is and Is Not Claimed

### What We DO Claim & Enforce in Code
1. **Multi-Tenant Row-Level Security (RLS):** Enforced natively at the PostgreSQL database level using `FORCE ROW LEVEL SECURITY`. Queries return zero rows when no valid tenant is established in the transaction context.
2. **Transaction-Local Scoping (`SET LOCAL`):** The application sets `app.current_tenant_id` exclusively with `is_local = true`, eliminating cross-tenant leakage between pooled connections (such as PgBouncer or SQLAlchemy QueuePool).
3. **Immutable Financial Records:** PostgreSQL database triggers strictly prohibit `UPDATE` and `DELETE` operations on `sale_transactions`, `sale_items`, `inventory_movements`, and `audit_logs`.
4. **Formula-Injection Sanitization:** All exported CSV records prepend an apostrophe (`'`) to any cell beginning with `=`, `+`, `-`, or `@` to prevent spreadsheet command execution.
5. **Least-Privilege Database Role:** The application runs as `stocksense_app`, a non-superuser role without `BYPASSRLS` privileges and without table-ownership permissions.
6. **Stateless JWT Validation:** Clerk JWTs are checked against cryptographic JWKS public keys verifying signature, expiration, issuer, and authorized party (`azp`). Local development fallback uses Argon2 / Bcrypt password hashing.

### What We DO NOT Claim (Transparent Operational Boundaries)
1. **AES-256 Encryption at Rest:** StockSense does not implement proprietary block-cipher software encryption in application code. Instead, encryption at rest is achieved via managed cloud platform volume encryption (AWS KMS / Supabase encrypted storage volumes).
2. **TLS 1.3 Termination:** The FastAPI application and Next.js development server listen over plain HTTP; TLS 1.3 termination is designated for reverse proxies (NGINX, Cloudflare, Traefik, or AWS ALB) in production deployments.
3. **Payment Card Industry (PCI-DSS) Processing:** StockSense records tender types (Cash, UPI, Card) for invoicing records only; it does not process, store, or transmit payment card numbers or bank credentials.

---

## 2. Threat Modeling & OWASP Top 10 Mitigations

| Threat Vector | Risk Description | StockSense Architectural Mitigation |
| :--- | :--- | :--- |
| **Broken Access Control** | Cashier calling Owner endpoints or Tenant A requesting Tenant B's items | Central `require_role(["OWNER"])` FastAPI dependency; composite tenant foreign keys `(tenant_id, id)`; RLS returns 404 for unowned resources. |
| **Injection (SQL & CSV)** | SQL injection via product search; formula injection via exported customer names | SQLAlchemy 2.0 parameterized expressions (zero string concatenation); CSV streaming sanitizer escapes formula characters. |
| **Identification & Auth Failures** | Token tampering, expired sessions, brute-force password attacks | Cryptographic JWKS signature validation; Rate limiting via SlowAPI (10 req/min on auth endpoints); immediate role checks against database. |
| **Cross-Site Scripting (XSS)** | Malicious HTML stored in product descriptions | React 19 JSX automated HTML escaping; Content Security Policy (CSP) headers in Next.js configuration. |
| **Mass-Assignment** | Malicious injection of `tenant_id` or `role` in POST requests | Strict Pydantic v2 schemas; `tenant_id` and `role` are never accepted in request bodies; derived exclusively from server-side security context. |
| **Insecure Direct Object Reference** | Enumerating sequential IDs to access competitor invoices | UUID v4 primary keys for all entities; `tenant_id` WHERE clause enforced in both ORM and database RLS. |
