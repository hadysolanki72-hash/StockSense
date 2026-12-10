# StockSense Commercial Evaluation & Demo Script (DEMO.md)

This walkthrough guides prospective retail partners, enterprise evaluators, and commercial stakeholders through an end-to-end operational evaluation of StockSense.

---

## Pre-requisites & Local Boot
1. **Database & Backend:**
   ```bash
   cd backend
   # Ensure virtual environment is active
   python -m app.db.seed
   uvicorn app.main:app --reload --port 8000
   ```
2. **Frontend Web App:**
   ```bash
   cd frontend
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

3. **1-Click Real-World Business Demo Credentials (available on `/login`):**
   - **Walkmart Supermarket (Owner):** `owner@walkmart.com` / `password123` *(Full access, executive analytics, costs & margins)*
   - **Walkmart Supermarket (Cashier):** `cashier@walkmart.com` / `password123` *(POS scanner, own transactions, costs masked)*
   - **Apex Electronics & Mobile (Owner):** `owner@apexelectronics.com` / `password123` *(Consumer electronics & tech retailer)*
   - **Apollo Care Pharmacy (Owner):** `owner@apollocare.com` / `password123` *(Pharma, wellness & healthcare supplies)*
   - **Urban Stitch Apparel (Owner):** `owner@urbanstitch.com` / `password123` *(Fashion, denim, footwear & accessories)*
   - **Platform Admin Console:** `admin@stocksense.local` / `adminpassword` *(Global multi-business sales & performance oversight)*

---

## 10-Minute Walkthrough Flow

### Minute 0–2: Owner Onboarding & First-Run Experience (FR-01, FR-02, FR-03)
1. Navigate to `http://localhost:3000/register`.
2. Register as a new user (or sign in with pre-seeded demo Owner `owner@freshcart.com` / `DemoPass123!`).
3. Observe the Getting Started Checklist on the Dashboard:
   - Step 1: Create a product category.
   - Step 2: Add initial inventory.
   - Step 3: Record your first sale.
4. Verify the top bar displays business identity and active role pill (`OWNER`).

### Minute 2–4: Inventory Catalog, Cost Masking & Low-Stock Alerts (FR-04, FR-05, FR-06)
1. Click **Inventory** in the sidebar.
2. View product table: notice SKU, Barcode, Selling Price, Cost Price, Stock Quantity, and Status Pills (`In Stock`, `Low Stock`, `Out of Stock`).
3. Add a new item:
   - Name: *Organic Assam Tea 250g*
   - SKU: *TEA-ASSAM-250*
   - Barcode: *8901234567890*
   - Selling Price: ₹140.00, Cost: ₹95.00
   - Stock: 5 units, Threshold: 10 units.
4. Notice immediate creation: an `INITIAL` inventory movement is logged, and because `5 <= 10`, the **Alert Bell** in the top header immediately lights up with a low-stock notification badge.

### Minute 4–6: Cashier Point of Sale & Atomic Checkout (FR-07, FR-09, FR-11)
1. Sign in as Cashier `cashier@freshcart.com` (or open an Incognito window).
2. Notice the streamlined Cashier interface: Sidebar shows only **POS**, **Inventory** (where wholesale costs and margins are hidden), and **My Sales**.
3. In POS view, enter barcode `8901234567890` into the auto-focused scan box and press Enter.
   - Product is instantly added to the cart.
4. Increase quantity to 2 units.
5. Select payment tender: `UPI` (note the disclaimer: *"Payment is recorded for the bill; StockSense does not process payments"*).
6. Click **Complete Sale**.
7. Observe the gapless invoice generated (`INV-000101`):
   - Formatted in Indian Rupees (`₹`).
   - Line-item breakdown, GST calculation, cashier name, and tenant header.
   - Click **Print / Download PDF** to preview printable receipt layout.

### Minute 6–8: Owner Analytics, Turnover, & Dead Stock Analysis (FR-12, FR-13, FR-14, FR-15, FR-16)
1. Switch back to Owner window.
2. View **Executive Dashboard**:
   - Live revenue, today's sales count, inventory valuation at cost.
   - Sales-over-time trend line.
3. Open **Analytics**:
   - **Sales Trends:** Toggle granularity between Day, Week, and Month with tenant timezone alignment (`Asia/Kolkata`).
   - **Inventory Turnover:** View turnover ratio computed as $\text{COGS} / \text{Average Inventory Value}$.
   - **Dead Stock:** Slide the inactivity window to 90 days. Observe items categorized into `NEVER_SOLD` and `NO_RECENT_SALES` with estimated capital locked up.
   - **Revenue Comparison:** Examine month-over-month growth percentage with zero-baseline handling (`+ New`).

### Minute 8–9: Regulatory Data Export & Forensic Audit Logs (FR-10, FR-17)
1. Navigate to **Reports**:
   - Select **Inventory Valuation Report (PDF)** $\rightarrow$ Download.
   - Select **Sales Summary (CSV)** $\rightarrow$ Download. Inspect CSV in Excel; confirm formula-injection characters are escaped with leading apostrophes.
2. Navigate to **Audit Logs**:
   - Verify every transaction, price change, and stock adjustment has an append-only JSON record documenting user, timestamp, and field deltas.

### Minute 9–10: Multi-Tenant Isolation & Platform Admin Verification (FR-18)
1. Log in as the second tenant Owner: `owner@metrostationery.com`.
2. Inspect the inventory and sales list:
   - Zero products or transactions from FreshCart Supermarket appear.
   - Attempting to access FreshCart's product ID directly via URL returns an explicit `404 Not Found` (never 403, preventing resource enumeration).
3. Open the **Platform Admin Console** (`/admin/tenants`):
   - Verify platform health status.
   - Verify that the administrator can view high-level counts only (e.g., Total Tenants: 2, Active Tenants: 2, System Uptime) and is cryptographically restricted from reading underlying tenant sales rows or product catalogs.
