# StockSense Known Limitations (KNOWN_LIMITATIONS.md)

In adherence to engineering integrity and Section 16 of the Master Build Specification, this document candidly outlines architectural boundaries and trade-offs of the v1.0 release.

---

1. **Single-Tenant Membership per User (v1 Constraint):**
   - In v1, a user account maps to exactly one tenant (`UNIQUE(user_id)` constraint in `tenant_members`). Multi-tenant switching for a single user identity (e.g., an accountant managing multiple retail stores) is planned for v2.
2. **Historical Wholesale Cost History:**
   - In v1, product `cost_price` represents current wholesale cost. Historical cost fluctuations over time are captured on `sale_items.unit_cost_at_sale` at the instant of sale, but overall opening inventory valuation uses current cost as a standard FIFO approximation.
3. **Payment Processing:**
   - StockSense is an operational point-of-sale inventory platform, not a payment gateway. Tenders (Cash, Card, UPI) are recorded for ledger accounting and receipt printing, but no financial card transactions are processed.
4. **Local Development Email Dispatch:**
   - In local development mode (`AUTH_MODE=local_dev`), invitation tokens and cashier signup links are displayed directly in the Owner UI for easy clipboard copying rather than invoking an external SMTP provider.
5. **Infrastructure Orchestration:**
   - Complete Dockerfiles and `docker-compose.yml` are provided. Production Kubernetes Helm charts and multi-region clusters are designated as cloud deployment targets.
6. **Hardware Barcode Scanners:**
   - Standard USB / Bluetooth keyboard-wedge scanners (which emulate keystrokes followed by an Enter key) work out-of-the-box in POS views. Camera-based optical scanning relies on standard browser WebRTC media capabilities.
