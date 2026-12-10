# StockSense UI/UX Redesign — Design Spec

- **Date:** 2026-11-11
- **Status:** Approved in conversation, awaiting written-spec review
- **Scope:** Entire frontend (`frontend/`): app pages, sign-in pages, landing page
- **Out of scope:** Backend, API contracts, business behaviour, the colour palette values

## 1. Goal

Make StockSense look and behave like a professional, modern, interactive product while keeping the
existing colour palette exactly. Success means:

1. Every app page uses the same shell, page header, spacing, type scale and components.
2. No page code contains raw hex colours, default Tailwind palette classes, or arbitrary font sizes
   (enforced by `lint:ui` in CI).
3. The app feels responsive: loading skeletons, toasts, row detail drawers, `Ctrl+K` command menu,
   keyboard shortcuts, short transitions.
4. All overlays are keyboard- and screen-reader-accessible, with automated tests proving it.
5. `npm run build` still produces the static export deployed to Firebase Hosting.

## 2. Problems found in the audit (baseline)

- 93 arbitrary font sizes (`text-[11px]` etc.) instead of the type scale.
- 8 radius variants mixed (`rounded`, `-sm`, `-md`, `-lg`, `-xl`, `-2xl`, `-3xl`, `-full`).
- Raw hex / default Tailwind colours in `register`, `pos`, `join`, `login`, `page.tsx` (landing),
  `BusinessAnalysisGraph.tsx`, `AppShell.tsx`.
- Page headers differ per page (`text-h1` on dashboard; `text-xl text-2xl` elsewhere; none on POS/auth).
- Shared components under-used (POS: 8 raw `<button>` vs 6 `<Button>`; `StatCard` on 2 pages).
- Decorative clutter on working screens (e.g. "Cryptographic Tenant Security" panel on dashboard).
- Bug: in demo mode every product shows "Out of Stock", because `demo-store.ts` products have no
  `stock_status` and `inventory/page.tsx:341` falls through to the out-of-stock label.

## 3. Approach

A hand-built component system (no Radix/shadcn runtime dependency), styled only with the existing
design tokens, then every page migrated onto it. Chosen over a Radix-based system (user preference:
no new runtime UI dependencies) and over in-place restyling (inconsistency would return).

## 4. Foundations

The colour tokens in `frontend/src/app/globals.css` (`:root` and `.dark`) are unchanged.
New non-colour tokens are added alongside them:

| Token group | Values | Usage |
|---|---|---|
| Radius | `sm` 6px, `md` 8px, `lg` 12px, `full` | sm: inputs, badges · md: buttons, cards · lg: modals, drawers · full: pills, avatars only |
| Spacing | 4px grid | Page padding 24px (32px ≥1280px), card padding 20px, section gap 24px |
| Type | Existing scale only (`display`, `h1`, `h2`, `h3`, `body`, `table`, `caption`, `overline`, `pos-item`, `pos-price`) | `tabular-nums` on money, quantities, SKUs |
| Elevation | `flat` (border only), `raised` (menus, popovers), `overlay` (modals, drawers) | Separate shadow values for light and dark |
| Motion | `fast` 120ms (hover/press), `base` 200ms (panels), one easing curve | All disabled under `prefers-reduced-motion: reduce` |
| Focus | Visible ring using `--focus-ring` | Every interactive element |

**Guardrail:** `npm run lint:ui` scans `src/**/*.tsx` and fails on hex colours, default Tailwind palette
classes (`bg-gray-500` etc.), and arbitrary font sizes (`text-[..px]`). It starts with an allowlist of
not-yet-migrated files; the allowlist shrinks each phase and is empty at the end. CI runs it.

## 5. Components (`frontend/src/components/ui/`)

**Primitives:** Button (variants `primary` / `secondary` / `ghost` / `danger`; sizes `sm` / `md` / `lg`;
`loading`), IconButton, Input, Select, Textarea, Checkbox, Switch, StatusBadge, Avatar, Kbd, Tooltip,
Skeleton, Spinner.

**Overlays:** Modal, Drawer, DropdownMenu, Popover, CommandMenu, Toast (provider + `toast()` call).
All overlays share two hooks:
- `useFocusTrap`: traps focus while open and returns focus to the trigger on close.
- `useDismiss`: closes on `Esc` and outside click.

Overlays render in a portal, carry correct ARIA roles, and menus support arrow-key navigation.

**Layout and data:** PageHeader (title, description, actions), Card, StatCard, Toolbar (search + filters),
Tabs, EmptyState, DataTable (sortable columns, sticky header, row click, skeleton rows, pagination,
built-in empty state).

**StatusBadge** derives stock status from `stock_quantity` and `reorder_threshold` when `stock_status`
is absent (0 → out, ≤ threshold → low, else in stock). This fixes the demo-mode bug.

**Review page:** `/design-system` renders every component in light and dark mode.

Existing `Badge`, `Button`, `Input`, `Modal`, `StatCard` are replaced or upgraded in place. Pages
migrate to the new components.

## 6. App shell and page layouts

### 6.1 Shell (all app pages except POS)

- **Grouped sidebar (left):**
  - logo;
  - tenant card (business name, role, plan);
  - Dashboard;
  - groups **Sell** (Point of sale, Sales & invoices; no `F1` shortcut, because browsers reserve
    it for help), **Stock** (Inventory, Alerts with
    open-alert count), **Insights** (Analytics, Reports), **Store** (Settings);
  - user menu at the bottom (profile, theme toggle, sign out).
  - Cashiers see only the items their role allows today.
  - The platform admin sees the Admin console with the teal admin accent.
- **Top bar:** breadcrumb, `Ctrl+K` search trigger, always-visible primary "Open POS" button.
- **CommandMenu (`Ctrl+K`):** jump to any page, search products by name/SKU/barcode and invoices
  by number.
- **Below 1024px:** the sidebar becomes a slide-out drawer opened from a top-bar menu button.

### 6.2 Standard list page (Inventory, Sales, Alerts, Reports, Settings sections, Admin tenants)

PageHeader (title, one-line summary with live counts, actions) → Card containing a Toolbar and a
DataTable. Clicking a row opens a Drawer with details and actions. For Inventory, the drawer shows
price/MRP, cost and margin (owner only), on-hand quantity, supplier, recent movements, and the
Adjust stock / Edit actions. Below 768px, tables render as stacked cards.

### 6.3 Dashboard

- Greeting and business/date line, plus a Today / 7 days / 30 days segmented control.
- Four StatCards: Net revenue (vs same weekday), Transactions (avg basket), Gross margin (owner only),
  Stock value.
- Revenue chart (2/3 width, hover tooltips, chart tokens) and a **Needs attention** list (1/3 width:
  out-of-stock, low-stock, dead-stock value) with a link to Alerts.
- Recent sales list.
- Removed: the "Cryptographic Tenant Security" panel and the quick-shortcut tiles.

### 6.4 POS register (full screen, no sidebar)

- **Header:** register / cashier / shift info, a connection status badge ("Online"; reserved for the
  future offline POS's queued-sales state), and Exit register (`Esc`).
- **Left:**
  - a large auto-focused scan/search field (`/` to focus);
  - category chips;
  - a product card grid (SKU, name, price, stock dot); out-of-stock cards are dimmed and can't be added.
- **Right cart panel:**
  - line items with quantity steppers; the last-scanned line is highlighted;
  - subtotal and GST line;
  - large total and a **Charge** button (`F2`).
- **Footer:** shortcut hints (`/` search, `+`/`−` quantity of the last item, `Del` remove, `F2` charge).
- Cost prices stay hidden for cashiers.
- Usable down to 768px (tablet).

### 6.5 Sign-in pages (login, register, join)

Centred card on the plain background. Logo, title, form built from the shared components, and the
one-click demo persona buttons kept as a tidy secondary list.

### 6.6 Landing page

Keep the content and section order, move all styling onto tokens, and cut the 18 animation components
down to the few that support the message. The exact set is decided with a mockup in that phase.
Unused animation components are deleted. Reduced-motion is respected.

## 7. Rollout

**Step 0 (before any code):**
1. `git init`.
2. Add a `.gitignore` covering `node_modules/`, `frontend/out/`, `frontend/.next/`, `.env`, `*.db`,
   `.coverage`, `.pytest_cache/`, `.superpowers/`.
3. Make a baseline commit.
4. Commit each phase separately after that.

| Phase | Deliverable | Checkpoint |
|---|---|---|
| 0 | Foundation tokens, `lint:ui` with allowlist, Vitest + Testing Library setup | Build and lint pass |
| 1 | All components, overlay hooks with tests, `/design-system` page | User reviews `/design-system` |
| 2 | Shell (sidebar, top bar, CommandMenu, Toast provider) | User reviews navigation |
| 3 | POS register | User runs a demo sale |
| 4 | Inventory and Sales (DataTable, drawers, stock-status fix) | User reviews |
| 5 | Dashboard, Analytics, Reports (chart token colours) | User reviews |
| 6 | Alerts, Settings, Admin | User reviews |
| 7 | Sign-in pages | User reviews |
| 8 | Landing page (mockup first) | User reviews; `lint:ui` allowlist empty |

**Rules for every phase:**
- No backend/API changes and no behaviour changes beyond the redesign.
- A migrated page's one-off markup is deleted.
- Before changing layouts or routing, read the bundled Next.js 16 docs in `node_modules/next/dist/docs/`
  (per `frontend/AGENTS.md`).

## 8. Testing

**Automated (Vitest + Testing Library, dev dependencies only):**
- `useFocusTrap` and `useDismiss`: focus trapping, `Esc`, outside click, focus return.
- DropdownMenu and CommandMenu: arrow-key navigation, Enter to select.
- DataTable: sorting, loading skeleton, empty state, row click.
- StatusBadge: status derivation from quantity and threshold.

**Every phase:**
- `npm run build` (static export), `npm run lint`, `npm run lint:ui`.
- Browser check of changed pages in light and dark mode, at desktop and at tablet/phone width.
- A keyboard-only walkthrough of the changed pages.

**POS:** an end-to-end demo-mode sale (scan, quantity change, `F2` charge, receipt preview, PDF download).

**Contrast:** text and status token pairs meet WCAG AA (4.5:1 for body text) on the surfaces they
sit on. If a pair fails, the fix is to change which surface it sits on, never the palette values.

## 9. Risks

- **Next.js 16 API differences:** mitigated by reading the bundled docs before shell/routing changes.
- **Hand-built overlay accessibility:** mitigated by the shared hooks and their automated tests.
- **Demo store vs real API shape differences** (e.g. the missing `stock_status`): components derive
  values defensively rather than trusting optional fields.
