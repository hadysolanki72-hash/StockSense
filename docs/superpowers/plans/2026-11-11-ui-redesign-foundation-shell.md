# StockSense UI Redesign: Foundation, Components and App Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver spec Step 0 and phases 0–2: a git baseline, foundation tokens and guardrails, the hand-built
component library with the `/design-system` review page, and the new grouped-sidebar app shell with `Ctrl+K`.

**Architecture:**
- Tokens live in `frontend/src/app/globals.css` (Tailwind v4 `@theme`).
- Components are client components in `frontend/src/components/ui/`, composed with a token-aware `cn()`.
- Overlays share the `Portal`, `useFocusTrap`, `useDismiss` and `useScrollLock` primitives in
  `frontend/src/components/ui/overlay/`.
- The shell is rebuilt behind the unchanged `<AppShell>{children}</AppShell>` API, so the existing pages
  keep working until their own phases migrate them.

**Tech Stack:** Next.js 16.4.2 (static export), React 19.3, Tailwind CSS 4.3, TypeScript 5, lucide-react,
clsx + tailwind-merge (already installed), TanStack Query 5. New dev-only dependencies: Vitest, jsdom,
Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-11-ui-redesign-design.md`

**Out of this plan:** spec phases 3–8 (POS, page migrations, sign-in pages, landing page). Each gets its own
plan after this one lands and is reviewed.

## Global Constraints

- The colour token values in `globals.css` `:root` and `.dark` must not change.
- No new runtime UI dependencies (no Radix, shadcn, Headless UI, etc.). The only new dependencies are dev
  dependencies: `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`,
  `@testing-library/user-event`, `@testing-library/jest-dom`.
- Radius: `sm` 6px (inputs, badges), `md` 8px (buttons, cards), `lg` 12px (modals, drawers), `full`
  (pills, avatars only).
- Spacing: 4px grid. Page padding 24px (32px ≥1280px), card padding 20px, section gap 24px.
- Type: existing scale only (`display`, `h1`, `h2`, `h3`, `body`, `table`, `caption`, `overline`,
  `pos-item`, `pos-price`). No `text-[..px]`. `tabular-nums` on money, quantities and SKUs.
- Motion: `fast` 120ms, `base` 200ms, one easing curve. Everything is disabled under
  `prefers-reduced-motion: reduce`.
- Every interactive element shows a visible focus ring using `--focus-ring`.
- No backend changes and no behaviour changes beyond the redesign.
- `npm run build` must keep producing the static export (`output: "export"`).
- Before changing layouts or routing, read the relevant guide in `frontend/node_modules/next/dist/docs/`
  (per `frontend/AGENTS.md`).
- Follow the existing pattern: named function exports, `"use client"` at the top of interactive components,
  imports via `@/`.
- Every component works in light mode and in dark mode (the `.dark` class on `<html>`).

## Review Focus

1. **Static prerender must not crash.** During `next build`, any component touching `document` or `window`
   at render time breaks the export. `Portal` must render nothing on the server.
   Test owner: Task 7 (`renderToString` test).
2. **Nested overlays.** Pressing `Esc` in a DropdownMenu opened inside a Modal must close only the menu,
   not the Modal. Test owner: Task 9.
3. **Token class merging.** `tailwind-merge` treats unknown `text-*` classes as colours, so
   `cn("text-h1", "text-text")` would silently drop the font size. Test owner: Task 2.
4. **Out-of-order search results.** In CommandMenu, a slow response for an older query must not overwrite
   the results for a newer query. Test owner: Task 13.
5. **Legacy usage keeps working.** Existing pages still pass `variant="outline"` and
   `variant="danger-high"` to Button, the old Badge variants, and the old Modal props during phases 0–2.
   These must still render correctly. Test owners: Task 6 (Button), Task 5 (Badge), Task 8 (Modal).

---

## File Structure

```
.gitignore                                      (Task 1)
.github/workflows/ci.yml                        (Task 4: add lint:ui + test steps)
frontend/
  package.json                                  (Tasks 2, 4: scripts + dev deps)
  vitest.config.mts, vitest.setup.ts            (Task 2)
  scripts/lint-ui-rules.mjs                     (Task 4: pure rule functions)
  scripts/lint-ui.mjs                           (Task 4: CLI)
  scripts/lint-ui-allowlist.json                (Task 4)
  src/app/globals.css                           (Task 3)
  src/lib/cn.ts                                 (Task 2)
  src/lib/stock-status.ts                       (Task 5)
  src/lib/api.ts                                (Task 16: sales.list invoice_number param)
  src/lib/providers.tsx                         (Task 16: mount ToastProvider)
  src/components/ui/
    Badge.tsx, StatusBadge.tsx                  (Task 5)
    Button.tsx, IconButton.tsx, Input.tsx, Select.tsx, Textarea.tsx,
    Checkbox.tsx, Switch.tsx, Kbd.tsx, Avatar.tsx, Spinner.tsx, Skeleton.tsx   (Task 6)
    overlay/Portal.tsx, overlay/useFocusTrap.ts, overlay/useDismiss.ts,
    overlay/useScrollLock.ts                    (Task 7)
    Modal.tsx, Drawer.tsx                       (Task 8)
    DropdownMenu.tsx, Popover.tsx, Tooltip.tsx  (Task 9)
    Toast.tsx                                   (Task 10)
    PageHeader.tsx, Card.tsx, StatCard.tsx, Toolbar.tsx, SegmentedControl.tsx,
    Tabs.tsx, EmptyState.tsx                    (Task 11)
    DataTable.tsx                               (Task 12)
    CommandMenu.tsx                             (Task 13)
    __tests__/*.test.tsx                        (one file per task)
  src/components/design-system/Gallery.tsx      (Task 14)
  src/app/design-system/page.tsx                (Task 14)
  src/components/layout/
    nav-config.ts                               (Task 15)
    AppShell.tsx (rewrite), Sidebar.tsx, TopBar.tsx, AppCommandMenu.tsx  (Task 16)
```

All test commands run from `frontend/`.

---

### Task 1: Git baseline (spec Step 0)

**Files:**
- Create: `.gitignore` (repo root)

- [ ] **Step 1: Create the `.gitignore`.** It must list exactly these entries plus `.claude/settings.local.json`:
  `node_modules/`, `frontend/out/`, `frontend/.next/`, `.env`, `*.db`, `.coverage`, `.pytest_cache/`,
  `.superpowers/`, `__pycache__/`, `frontend/tsconfig.tsbuildinfo`, `.firebase/`.
- [ ] **Step 2: Initialise the repository and check the ignore list.**
  Run: `git init && git add -A && git status --short | grep -E "\.env$|stocksense\.db|node_modules|/out/"`
  Expected: no output (none of these files are staged).
- [ ] **Step 3: Commit.** `git commit -m "chore: baseline before UI redesign"`

### Task 2: Test harness and token-aware `cn()`

**Files:**
- Modify: `frontend/package.json` (add the dev deps from Global Constraints; scripts `"test": "vitest run"`,
  `"test:watch": "vitest"`)
- Create: `frontend/vitest.config.mts`
- Create: `frontend/vitest.setup.ts`
- Create: `frontend/src/lib/cn.ts`
- Test: `frontend/src/lib/__tests__/cn.test.ts`

**Interfaces:**
- Produces: `cn(...inputs: ClassValue[]): string` (`ClassValue` from `clsx`).

- [ ] **Step 1: Install the dev dependencies.**
  Run: `npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom`
- [ ] **Step 2: Configure Vitest.**
  - `vitest.config.mts`: `plugins: [react()]`, `test.environment: "jsdom"`,
    `test.setupFiles: ["./vitest.setup.ts"]`, `resolve.alias: { "@": <abs path to ./src> }`,
    `test.include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.mjs"]`.
  - `vitest.setup.ts`: imports `@testing-library/jest-dom/vitest`.
- [ ] **Step 3: Write the failing test.**

```ts
import { cn } from "@/lib/cn";
it("keeps a type-scale size next to a text colour", () => {
  expect(cn("text-h1", "text-text")).toBe("text-h1 text-text");
});
it("dedupes conflicting type-scale sizes, last wins", () => {
  expect(cn("text-body", "text-caption")).toBe("text-caption");
});
it("dedupes conflicting colours, last wins", () => {
  expect(cn("text-text", "text-text-muted")).toBe("text-text-muted");
});
it("drops falsy values", () => {
  expect(cn("a", false, undefined, "b")).toBe("a b");
});
```

- [ ] **Step 4: Run it and confirm it fails.** Run: `npm test -- cn` Expected: FAIL (module not found).
- [ ] **Step 5: Implement `cn`.** Use `extendTailwindMerge` with `extend.classGroups["font-size"] = [{ text:
  ["display","h1","h2","h3","body","table","caption","overline","pos-item","pos-price"] }]`, wrapped around
  `clsx`. If the colour test fails, also extend `classGroups["text-color"]` with the token colour names
  (`text`, `text-secondary`, `text-muted`, `accent`, `accent-text`, and the `success`/`warning`/`danger`/
  `info`/`admin` `-text` variants).
- [ ] **Step 6: Run the test and confirm it passes.** Run: `npm test -- cn` Expected: 4 passed.
- [ ] **Step 7: Commit.** `git commit -am "test: add vitest harness and token-aware cn()"` (also `git add` the
  new files).

### Task 3: Foundation tokens

**Files:**
- Modify: `frontend/src/app/globals.css`

**Interfaces:**
- Produces these Tailwind utilities, used by every later task:
  - radius: `rounded-sm` (6px), `rounded-md` (8px), `rounded-lg` (12px);
  - shadows: `shadow-raised`, `shadow-overlay`;
  - easing: `ease-standard`;
  - durations: `duration-120`, `duration-200`;
  - focus: the `focus-ring` utility.

- [ ] **Step 1: Add the radius tokens.** Inside `@theme`: `--radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px;`.
- [ ] **Step 2: Add the elevation tokens.**
  - `@theme`: `--shadow-raised: var(--elev-raised); --shadow-overlay: var(--elev-overlay);`
  - `:root`: `--elev-raised: 0 4px 12px rgba(15,15,25,0.08), 0 1px 2px rgba(15,15,25,0.06);`
    `--elev-overlay: 0 16px 48px rgba(15,15,25,0.18);`
  - `.dark`: `--elev-raised: 0 4px 12px rgba(0,0,0,0.5), 0 0 0 1px var(--border);`
    `--elev-overlay: 0 16px 48px rgba(0,0,0,0.6), 0 0 0 1px var(--border);`
- [ ] **Step 3: Add the easing token.** `@theme`: `--ease-standard: cubic-bezier(0.2, 0, 0, 1);`
- [ ] **Step 4: Add the focus utility.**

```css
@utility focus-ring { @apply outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]; }
```

- [ ] **Step 5: Add the reduced-motion block.** Under `@media (prefers-reduced-motion: reduce)`, set
  `animation-duration: 0.01ms !important; animation-iteration-count: 1 !important;`
  `transition-duration: 0.01ms !important; scroll-behavior: auto !important;` on `*, ::before, ::after`.
- [ ] **Step 6: Confirm the palette is untouched.**
  Run: `git diff -U0 src/app/globals.css | grep -E "^-\s+--(bg|surface|border|text|accent|success|warning|danger|info|admin|chart|dead)"`
  Expected: no output (no colour token removed or changed).
- [ ] **Step 7: Build.** Run: `npm run build` Expected: `✓ Compiled successfully` and the pages exported.
- [ ] **Step 8: Commit.** `git commit -am "feat(ui): add radius, elevation, motion and focus tokens"`

### Task 4: `lint:ui` guardrail

**Files:**
- Create: `frontend/scripts/lint-ui-rules.mjs`
- Create: `frontend/scripts/lint-ui.mjs`
- Create: `frontend/scripts/lint-ui-allowlist.json`
- Test: `frontend/scripts/lint-ui-rules.test.mjs`
- Modify: `frontend/package.json` (script `"lint:ui": "node scripts/lint-ui.mjs"`)
- Modify: `.github/workflows/ci.yml` (in `frontend-check`, after lint: `npm run lint:ui` and `npm test`,
  neither with `|| true`)

**Interfaces:**
- Produces: `findViolations(source: string): { line: number; rule: "hex" | "palette" | "font-size"; match: string }[]`
- Produces: `checkFiles(files: { path: string; source: string }[], allowlist: string[]): { violations: (Violation & { path: string })[]; staleAllowlist: string[] }`
  - `path` is POSIX-relative to `frontend/`.
  - `staleAllowlist` lists allowlisted files that have no violations left, so the list must shrink.

- [ ] **Step 1: Write the failing tests.**

```js
import { findViolations, checkFiles } from "./lint-ui-rules.mjs";
it("flags hex colours", () => expect(findViolations('className="bg-[#B91C1C]"')[0].rule).toBe("hex"));
it("flags default palette classes", () => expect(findViolations('className="text-emerald-300"')[0].rule).toBe("palette"));
it("flags arbitrary font sizes", () => expect(findViolations('className="text-[11px]"')[0].rule).toBe("font-size"));
it("allows token classes", () => expect(findViolations('className="bg-accent text-text-muted text-caption"')).toEqual([]));
it("reports 1-based line numbers", () => expect(findViolations('a\nb text-[13px]')[0].line).toBe(2));
it("skips lines marked lint-ui-ignore", () => expect(findViolations('href="#add" // lint-ui-ignore')).toEqual([]));
it("ignores allowlisted files and reports stale entries", () => {
  const r = checkFiles([{ path: "src/a.tsx", source: "text-[9px]" }, { path: "src/b.tsx", source: "ok" }], ["src/a.tsx", "src/b.tsx"]);
  expect(r.violations).toEqual([]);
  expect(r.staleAllowlist).toEqual(["src/b.tsx"]);
});
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- lint-ui` Expected: FAIL.
- [ ] **Step 3: Implement the rules in `lint-ui-rules.mjs`.**
  - hex: `/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/`
  - palette: `/\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|divide|placeholder|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/`
  - font-size: `/\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/`
- [ ] **Step 4: Implement the CLI in `lint-ui.mjs`.**
  - Scans `src/**/*.tsx`.
  - Prints `path:line rule match` for each violation and `stale allowlist entry: path` for each stale entry.
  - Exits 1 if either list is non-empty, otherwise prints `lint:ui ✓ (N files allowlisted)`.
- [ ] **Step 5: Run the tests and confirm they pass.** Run: `npm test -- lint-ui` Expected: 7 passed.
- [ ] **Step 6: Fill the allowlist.** Run `npm run lint:ui` once, then put every reported path, sorted, in
  `lint-ui-allowlist.json`. Run it again. Expected: `lint:ui ✓`.
- [ ] **Step 7: Commit.** `git add -A && git commit -m "feat(ui): add lint:ui guardrail with allowlist and CI step"`

### Task 5: Stock status derivation, StatusBadge and Badge restyle

**Files:**
- Create: `frontend/src/lib/stock-status.ts`
- Create: `frontend/src/components/ui/StatusBadge.tsx`
- Modify: `frontend/src/components/ui/Badge.tsx`
- Test: `frontend/src/components/ui/__tests__/status.test.tsx`

**Interfaces:**
- Produces: `type StockStatus = "in_stock" | "low_stock" | "out_of_stock"`
- Produces: `deriveStockStatus(p: { stock_quantity: number; reorder_threshold: number; stock_status?: StockStatus | null }): StockStatus`
- Produces: `StatusBadge({ product }: { product: Parameters<typeof deriveStockStatus>[0] })`
  - Labels: "In stock", "Low stock", "Out of stock".
  - Renders a leading `currentColor` dot.
- Produces: `Badge` keeps its exact `BadgeVariant` union and props (`children`, `variant`, `className`, `size`).

- [ ] **Step 1: Write the failing tests.**

```tsx
it("trusts an explicit status", () => expect(deriveStockStatus({ stock_quantity: 0, reorder_threshold: 5, stock_status: "in_stock" })).toBe("in_stock"));
it("derives out at 0 and below", () => {
  expect(deriveStockStatus({ stock_quantity: 0, reorder_threshold: 5 })).toBe("out_of_stock");
  expect(deriveStockStatus({ stock_quantity: -2, reorder_threshold: 5 })).toBe("out_of_stock");
});
it("derives low at the threshold", () => expect(deriveStockStatus({ stock_quantity: 5, reorder_threshold: 5 })).toBe("low_stock"));
it("derives in stock above the threshold", () => expect(deriveStockStatus({ stock_quantity: 119, reorder_threshold: 21 })).toBe("in_stock"));
it("renders the demo bug case as In stock", () => {
  render(<StatusBadge product={{ stock_quantity: 119, reorder_threshold: 21 }} />);
  expect(screen.getByText("In stock")).toBeInTheDocument();
});
it("keeps legacy Badge variants", () => {
  render(<Badge variant="owner">Owner</Badge>);
  expect(screen.getByText("Owner").className).toMatch(/bg-accent-subtle/);
});
```
- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- status` Expected: FAIL.
- [ ] **Step 3: Implement `deriveStockStatus` and `StatusBadge`.** Restyle Badge:
  - `rounded-sm` instead of `rounded-full`;
  - `text-caption` for `md`, `text-overline normal-case tracking-normal` for `sm` (instead of
    `text-[11px]`);
  - use `cn`.
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- status` Expected: PASS.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): derive stock status and add StatusBadge"`

### Task 6: Basic controls

**Files:**
- Modify: `frontend/src/components/ui/Button.tsx`
- Modify: `frontend/src/components/ui/Input.tsx`
- Create: `IconButton.tsx`, `Select.tsx`, `Textarea.tsx`, `Checkbox.tsx`, `Switch.tsx`, `Kbd.tsx`,
  `Avatar.tsx`, `Spinner.tsx`, `Skeleton.tsx` (all in `frontend/src/components/ui/`)
- Test: `frontend/src/components/ui/__tests__/controls.test.tsx`

**Interfaces (Produces):**
- **Button**
  - `Button(props: ButtonHTMLAttributes & { variant?: "primary" | "secondary" | "ghost" | "danger" | "admin" | "outline" | "danger-high"; size?: "sm" | "md" | "lg"; isLoading?: boolean; icon?: ReactNode })`
  - `outline` renders as `secondary`, and `danger-high` renders as `danger` (legacy aliases, removed in phase 8).
  - Heights: `sm` h-8, `md` h-9, `lg` h-11.
  - `rounded-md`, the `focus-ring` utility, and `type="button"` unless a type is passed.
  - While `isLoading`, the button is disabled and has `aria-busy="true"`.
- **IconButton:** `IconButton({ label, icon, variant?: "ghost" | "secondary", size?: "sm" | "md", ...ButtonHTMLAttributes })`
  - `label` is required and becomes `aria-label`.
- **Form fields:**
  - `Input(props: InputHTMLAttributes & { label?: string; error?: string; helperText?: string; icon?: ReactNode })`
    - The id falls back to `useId()`, so the label is always associated.
    - The error is linked with `aria-describedby`, and `aria-invalid` is set when there's an error.
  - `Select(props: SelectHTMLAttributes & { label?: string; error?: string })` and
    `Textarea(props: TextareaHTMLAttributes & { label?: string; error?: string })` follow the same rules.
- **Checkbox and Switch:**
  - `Checkbox(props: Omit<InputHTMLAttributes, "type"> & { label: string })`
  - `Switch({ checked, onCheckedChange, label, disabled? }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; disabled?: boolean })`
    - Renders a `<button role="switch" aria-checked>`.
- **Small display components:**
  - `Kbd({ children })`
  - `Avatar({ name, size?: "sm" | "md" })`, plus the exported `initials(name: string): string`.
  - `Spinner({ size?: "sm" | "md"; label?: string })` uses `role="status"` with an sr-only label that
    defaults to "Loading".
  - `Skeleton({ className })`

- [ ] **Step 1: Write the failing tests.**

```tsx
it("maps legacy outline to secondary styling", () => {
  render(<><Button variant="outline">A</Button><Button variant="secondary">B</Button></>);
  expect(screen.getByText("A").closest("button")!.className).toBe(screen.getByText("B").closest("button")!.className);
});
it("disables and marks busy while loading", () => {
  render(<Button isLoading>Save</Button>);
  const b = screen.getByRole("button"); expect(b).toBeDisabled(); expect(b).toHaveAttribute("aria-busy", "true");
});
it("defaults to type=button", () => { render(<Button>x</Button>); expect(screen.getByRole("button")).toHaveAttribute("type", "button"); });
it("associates an Input label without id or name", () => { render(<Input label="Email" />); expect(screen.getByLabelText("Email")).toBeInTheDocument(); });
it("links an Input error", () => { render(<Input label="Email" error="Required" />); const i = screen.getByLabelText("Email"); expect(i).toHaveAttribute("aria-invalid", "true"); expect(i).toHaveAccessibleDescription("Required"); });
it("toggles a Switch", async () => {
  const fn = vi.fn(); render(<Switch checked={false} onCheckedChange={fn} label="Tax inclusive" />);
  await userEvent.click(screen.getByRole("switch", { name: "Tax inclusive" })); expect(fn).toHaveBeenCalledWith(true);
});
it("computes initials", () => { expect(initials("Rakesh Patel")).toBe("RP"); expect(initials("Admin")).toBe("A"); expect(initials("  ")).toBe("?"); });
it("labels an IconButton", () => { render(<IconButton label="Close" icon={<span />} />); expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument(); });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- controls` Expected: FAIL.
- [ ] **Step 3: Implement the components** to the interfaces above, using only token classes and `cn`.
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- controls` Expected: 8 passed.
- [ ] **Step 5: Check that the existing pages still build.** Run: `npm run build` Expected: success.
- [ ] **Step 6: Commit.** `git add -A && git commit -m "feat(ui): basic controls on design tokens"`

### Task 7: Overlay primitives

**Files:**
- Create: `frontend/src/components/ui/overlay/Portal.tsx`
- Create: `frontend/src/components/ui/overlay/useFocusTrap.ts`
- Create: `frontend/src/components/ui/overlay/useDismiss.ts`
- Create: `frontend/src/components/ui/overlay/useScrollLock.ts`
- Test: `frontend/src/components/ui/__tests__/overlay.test.tsx`

**Interfaces (Produces):**
- `Portal({ children })`
  - Renders into `document.body` only after mount, and renders nothing on the server.
- `useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean): void`
  - On activation: remembers `document.activeElement` and focuses the first focusable descendant. With no
    focusable descendant it focuses the container, which needs `tabIndex={-1}`.
  - While active: `Tab` and `Shift+Tab` cycle within the container.
  - On deactivation: restores focus to the remembered element.
- `useDismiss(ref: RefObject<HTMLElement | null>, active: boolean, onDismiss: () => void, opts?: { escape?: boolean; outsideClick?: boolean; ignoreRefs?: RefObject<HTMLElement | null>[] }): void`
  - `escape` and `outsideClick` default to true.
  - Keeps a module-level stack of active overlays. Only the topmost one reacts to `Esc` or an outside
    `pointerdown`.
- `useScrollLock(active: boolean): void`
  - Sets `overflow: hidden` on body and restores the previous value.
  - Uses a reference count, so nested locks don't unlock early.

- [ ] **Step 1: Write the failing tests.**

```tsx
it("renders nothing on the server", () => {
  expect(renderToString(<Portal><p>hi</p></Portal>)).toBe("");
});
it("traps Tab and restores focus on close", async () => {
  // Harness: a trigger button outside, plus a container with buttons "one" and "two" rendered when open.
  // After open: "one" has focus; Tab -> "two"; Tab -> "one". After close: the trigger has focus.
});
it("only the topmost overlay handles Escape", async () => {
  // Harness: two nested active useDismiss containers, outer onDismiss=a, inner onDismiss=b.
  // Press Escape: b called once, a not called.
});
it("ignores pointerdown inside ignoreRefs", async () => { /* clicking the trigger listed in ignoreRefs does not dismiss */ });
it("reference-counts scroll lock", () => { /* two locks; release one: still hidden; release both: restored */ });
```

  Each comment is the exact scenario and assertion the test implements.
- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- overlay` Expected: FAIL.
- [ ] **Step 3: Implement the four primitives** to the interfaces above.
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- overlay` Expected: 5 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): overlay primitives (portal, focus trap, dismiss stack, scroll lock)"`

### Task 8: Modal and Drawer

**Files:**
- Modify: `frontend/src/components/ui/Modal.tsx`
- Create: `frontend/src/components/ui/Drawer.tsx`
- Test: `frontend/src/components/ui/__tests__/dialogs.test.tsx`

**Interfaces:**
- Consumes: Task 7 primitives, plus `IconButton` from Task 6.
- Produces: `Modal({ isOpen, onClose, title, description?, children, footer?, maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" })`
  - The props are a superset of the current ones.
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby` pointing at the title, and
    `aria-describedby` pointing at the description when given.
  - `rounded-lg`, `shadow-overlay`, an overlay backdrop of `var(--overlay)`, and a 200ms `ease-standard`
    fade/scale.
- Produces: `Drawer({ isOpen, onClose, title, description?, children, footer?, side?: "right" | "left", width?: "md" | "lg" })`
  - `side` defaults to `"right"`. `md` is 400px and `lg` is 560px; both are full width below 640px.
  - Same ARIA, focus and dismiss behaviour as Modal. Slides in over 200ms.

- [ ] **Step 1: Write the failing tests.**

```tsx
it("exposes an accessible dialog", () => {
  render(<Modal isOpen onClose={() => {}} title="Adjust stock" description="Reason required">x</Modal>);
  expect(screen.getByRole("dialog", { name: "Adjust stock" })).toHaveAccessibleDescription("Reason required");
});
it("closes on Escape and on the close button", async () => { /* onClose called once for each */ });
it("renders nothing when closed", () => { /* queryByRole("dialog") is null */ });
it("Drawer is a labelled dialog on the chosen side", () => { /* side="left" -> container has class left-0 */ });
it("returns focus to the opener after close", async () => { /* uses a harness with a toggle button */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- dialogs` Expected: FAIL.
- [ ] **Step 3: Implement Modal and Drawer.**
- [ ] **Step 4: Run the tests and confirm they pass**, then build.
  Run: `npm test -- dialogs && npm run build` Expected: PASS, then the build succeeds (the existing Modal
  callers compile unchanged).
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): accessible Modal and Drawer"`

### Task 9: DropdownMenu, Popover, Tooltip

**Files:**
- Create: `frontend/src/components/ui/DropdownMenu.tsx`
- Create: `frontend/src/components/ui/Popover.tsx`
- Create: `frontend/src/components/ui/Tooltip.tsx`
- Test: `frontend/src/components/ui/__tests__/menus.test.tsx`

**Interfaces:**
- Consumes: Task 7 primitives, plus `Modal` from Task 8 (test only).
- Produces: `type MenuItem = { label: string; onSelect: () => void; icon?: ReactNode; danger?: boolean; disabled?: boolean } | { type: "separator" }`
- Produces: `DropdownMenu({ trigger, triggerLabel, items, align?: "start" | "end" })`
  - The component renders `trigger` inside its own `<button aria-haspopup="menu" aria-expanded>`, labelled
    with `triggerLabel`.
  - The menu is `role="menu"` with `role="menuitem"` items.
  - `ArrowDown` and `ArrowUp` move focus and wrap; `Home` and `End` jump; `Enter` and `Space` select and
    close.
  - `Esc` closes and returns focus to the trigger.
  - The menu is positioned under the trigger (absolute, `shadow-raised`, `rounded-md`).
- Produces: `Popover({ trigger, triggerLabel, children, align?: "start" | "end" })`
  - Same open/dismiss behaviour and a `role="dialog"` panel without a focus trap.
- Produces: `Tooltip({ content: string; children: ReactElement; side?: "top" | "bottom" })`
  - Shows on hover after 300ms and immediately on focus. Hides on `Esc`, blur or mouse leave.
  - Sets `aria-describedby` on the child.

- [ ] **Step 1: Write the failing tests.**

```tsx
it("navigates items with arrow keys and wraps", async () => { /* open via Enter on trigger; ArrowDown x3 over 2 items -> focus on first */ });
it("selects with Enter and closes", async () => { /* onSelect called; menu gone; focus on trigger */ });
it("skips separators and disabled items", async () => {});
it("Escape inside a menu inside a Modal closes only the menu", async () => {
  // Review Focus #2: Modal open, DropdownMenu open inside it; press Escape once.
  // expect(queryByRole("menu")).toBeNull(); expect(getByRole("dialog")).toBeInTheDocument(); modal onClose not called.
});
it("Tooltip describes its trigger on focus", async () => { /* focus button -> toHaveAccessibleDescription(content) */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- menus` Expected: FAIL.
- [ ] **Step 3: Implement the three components.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- menus` Expected: 5 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): DropdownMenu, Popover and Tooltip"`

### Task 10: Toasts

**Files:**
- Create: `frontend/src/components/ui/Toast.tsx`
- Test: `frontend/src/components/ui/__tests__/toast.test.tsx`

**Interfaces (Produces):**
- `toast(opts: { title: string; description?: string; variant?: "success" | "error" | "info"; durationMs?: number }): string`
  - Returns the toast's id.
  - Callable from anywhere, through a module-level store.
  - `durationMs` defaults to 4000 for success and info, and 6000 for error.
- `dismissToast(id: string): void`
- `ToastProvider()` is the viewport, fixed at the bottom right.
  - At most 3 toasts are visible; the oldest is dropped first.
  - success and info toasts sit in an `aria-live="polite"` region; error toasts use `role="alert"`.
  - Each toast has a close IconButton.

- [ ] **Step 1: Write the failing tests** (fake timers).

```tsx
it("shows and auto-dismisses after the duration", () => { /* toast({title:"Saved"}) -> visible; advance 4000ms -> gone */ });
it("keeps errors longer and announces them as alerts", () => { /* variant error: role alert; still visible at 4000ms, gone at 6000ms */ });
it("caps the stack at three", () => { /* four toasts -> first title absent, last three present */ });
it("works before the provider mounts", () => { /* toast() called first, then render(<ToastProvider/>) shows it */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- toast` Expected: FAIL.
- [ ] **Step 3: Implement the store, using `useSyncExternalStore`, plus the viewport.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- toast` Expected: 4 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): toast notifications"`

### Task 11: Layout components

**Files:**
- Create: `PageHeader.tsx`, `Card.tsx`, `Toolbar.tsx`, `SegmentedControl.tsx`, `Tabs.tsx`, `EmptyState.tsx`
  (all in `frontend/src/components/ui/`)
- Modify: `frontend/src/components/ui/StatCard.tsx`
- Test: `frontend/src/components/ui/__tests__/layout.test.tsx`

**Interfaces (Produces):**
- **Page and card structure:**
  - `PageHeader({ title, description?, actions? })`: the title is an `<h1 class="text-h1">`. The
    description is `text-body text-text-muted`. The actions sit on the right and wrap below 640px.
  - `Card({ children, className?, padding?: "none" | "md" })`: `md` is 20px. Uses `bg-surface`,
    `border border-border` and `rounded-md`.
  - `CardHeader({ title, description?, actions? })` is exported from `Card.tsx`.
- **Toolbar and search:**
  - `Toolbar({ children })`
  - `SearchInput({ value, onChange: (v: string) => void, placeholder, label })`. The `label` is an
    sr-only label. A clear button appears when `value` isn't empty.
- **Choice controls:**
  - `SegmentedControl<T extends string>({ label, options: { value: T; label: string }[]; value: T; onChange: (v: T) => void })`
    - `role="radiogroup"` with `role="radio"` items.
    - Arrow keys move the selection; only the selected item can receive Tab focus (roving tabindex).
  - `Tabs<T extends string>({ tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void })`
    - `role="tablist"` and `role="tab"` with `aria-selected`.
    - Arrow keys, Home and End.
- **EmptyState:** `EmptyState({ icon?, title, description?, action? })`
- **StatCard:** `StatCard` keeps its current props and adds `isLoading?: boolean`, which renders Skeletons
  in place of the value. Uses `rounded-md` and no hover shadow.

- [ ] **Step 1: Write the failing tests.**

```tsx
it("PageHeader renders a single h1", () => { /* getByRole("heading",{level:1,name:"Inventory"}) */ });
it("SegmentedControl moves selection with arrows", async () => { /* focus selected "All", ArrowRight -> onChange("in_stock") */ });
it("Tabs exposes selection", () => { /* aria-selected true on active tab */ });
it("SearchInput clears", async () => { /* value "atta" -> click Clear search -> onChange("") */ });
it("StatCard shows skeleton while loading", () => { /* isLoading -> value text absent */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- layout` Expected: FAIL.
- [ ] **Step 3: Implement the components.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- layout` Expected: 5 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): page header, card, toolbar, segmented control, tabs, empty state"`

### Task 12: DataTable

**Files:**
- Create: `frontend/src/components/ui/DataTable.tsx`
- Test: `frontend/src/components/ui/__tests__/datatable.test.tsx`

**Interfaces:**
- Consumes: `Skeleton`, `EmptyState`, `Button`
- Produces: `type Column<T> = { id: string; header: string; cell: (row: T) => ReactNode; sortValue?: (row: T) => string | number; align?: "left" | "right"; width?: string; hideBelow?: "md" | "lg" }`
- Produces: `type SortState = { columnId: string; direction: "asc" | "desc" } | null`
- Produces: `DataTable<T>(props)` with these props:

| Prop | Type |
|---|---|
| `columns` | `Column<T>[]` |
| `rows` | `T[]` |
| `getRowId` | `(row: T) => string` |
| `isLoading?` | `boolean` |
| `onRowClick?` | `(row: T) => void` |
| `selectedRowId?` | `string \| null` |
| `emptyState?` | `ReactNode` |
| `sort?` | `SortState` |
| `onSortChange?` | `(s: SortState) => void` |
| `pagination?` | `{ page: number; pageSize: number; total: number; onPageChange: (p: number) => void }` |
| `caption` | `string` (sr-only) |

**Behaviour:**
- **Sorting:**
  - Sorting runs on the client when `onSortChange` is absent. Clicking a header cycles asc → desc → none.
  - Sortable headers are buttons, with `aria-sort` on the `th`.
- **Rows:**
  - Clickable rows get `tabIndex=0` and respond to `Enter` and `Space`.
  - The selected row uses `bg-accent-subtle`.
- **Loading and empty:** loading shows `pagination.pageSize` skeleton rows (8 without pagination). With no
  rows and not loading, it shows `emptyState`.
- **Layout:** the header row is sticky.
- **Small screens:** below 768px it renders a stacked card list. The first column is the card title, and
  the other columns are label/value pairs.

- [ ] **Step 1: Write the failing tests.**

```tsx
const rows = [{ id: "a", name: "Atta", stock: 119 }, { id: "b", name: "Besan", stock: 0 }];
it("sorts client-side and sets aria-sort", async () => { /* click "Stock" header -> first data row "Besan", th aria-sort="ascending"; click again -> "Atta" first, "descending" */ });
it("activates rows by click and keyboard", async () => { /* click row -> onRowClick(rows[0]); focus row + Enter -> called again */ });
it("shows skeleton rows while loading", () => { /* isLoading, pageSize 5 -> 5 rows with data-skeleton */ });
it("shows the empty state", () => { /* rows [] -> emptyState text visible */ });
it("paginates", async () => { /* total 30, pageSize 10, page 1 -> "Next" calls onPageChange(2); "Previous" disabled */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- datatable` Expected: FAIL.
- [ ] **Step 3: Implement DataTable.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- datatable` Expected: 5 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): DataTable with sorting, row activation, loading, empty and pagination"`

### Task 13: CommandMenu

**Files:**
- Create: `frontend/src/components/ui/CommandMenu.tsx`
- Test: `frontend/src/components/ui/__tests__/command.test.tsx`

**Interfaces:**
- Consumes: Modal-style overlay behaviour (Task 7 primitives, used directly).
- Produces: `type CommandItem = { id: string; label: string; hint?: string; icon?: ReactNode; onSelect: () => void }`
- Produces: `type CommandSource = { id: string; heading: string; search: (query: string) => CommandItem[] | Promise<CommandItem[]>; minQueryLength?: number }`
- Produces: `CommandMenu({ open, onOpenChange, sources, placeholder? })`
  - **Querying:**
    - The input is auto-focused.
    - Sync sources update immediately. Async sources are debounced by 150ms.
    - Only the response for the latest query is applied; older responses are ignored.
  - **Results:**
    - Results are grouped by `heading`. Empty groups are hidden.
    - "No results" appears when every group is empty.
  - **Keyboard:**
    - `ArrowUp` and `ArrowDown` move the active item across groups, with `aria-activedescendant` on the input.
    - `Enter` runs `onSelect` and closes the menu.
    - `Esc` closes it.
  - ARIA roles: `combobox`, `listbox` and `option`.
- Produces: `useCommandMenuHotkey(onOpen: () => void): void`
  - `Ctrl+K` (or `Meta+K`) calls `preventDefault` and then `onOpen`.

- [ ] **Step 1: Write the failing tests** (fake timers for the debounce).

```tsx
it("filters a sync source", async () => { /* type "inv" -> option "Inventory" present, "Settings" absent */ });
it("moves across groups and selects with Enter", async () => { /* ArrowDown twice lands in second group; Enter -> its onSelect called; onOpenChange(false) */ });
it("ignores stale async responses", async () => {
  // Review Focus #4: search("a") resolves after 500ms with ["Old"], search("ab") resolves after 50ms with ["New"].
  // Type "a", then "ab"; advance all timers; expect "New" present and "Old" absent.
});
it("opens on Ctrl+K", () => { /* fireEvent.keyDown(window,{key:"k",ctrlKey:true}) -> onOpen called, defaultPrevented */ });
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- command` Expected: FAIL.
- [ ] **Step 3: Implement CommandMenu and the hotkey hook.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- command` Expected: 4 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): Ctrl+K command menu"`

### Task 14: `/design-system` review page (phase 1 checkpoint)

**Files:**
- Create: `frontend/src/components/design-system/Gallery.tsx` (client)
- Create: `frontend/src/app/design-system/page.tsx` (server component)

**Interfaces:**
- Consumes: every component from Tasks 5–13.
- `page.tsx` exports `metadata = { title: "Design system · StockSense", robots: { index: false } }` and
  renders `<Gallery />`.

- [ ] **Step 1: Read the docs.** Read the App Router pages and metadata guides in
  `node_modules/next/dist/docs/01-app/` and confirm the `metadata` export shape for Next 16.
- [ ] **Step 2: Build the Gallery.**
  - **Sections in order:** Tokens (radius, elevation, type scale, colour swatches read from the CSS
    variables), Buttons, Form controls, Badges & status, Feedback (Spinner, Skeleton, Toast triggers),
    Overlays (Modal, Drawer, DropdownMenu, Popover, Tooltip, CommandMenu), Layout (PageHeader, Card,
    StatCard, Toolbar + SearchInput, SegmentedControl, Tabs, EmptyState), and DataTable with 6
    Walkmart-like rows (sortable, a row opens a Drawer, plus loading and empty toggles).
  - **Theme toggle:** a Switch at the top using `useTheme().toggleTheme`.
  - Mount `<ToastProvider />` locally in this page.
- [ ] **Step 3: Verify.** Run: `npm test && npm run lint && npm run lint:ui && npm run build`
  Expected: all pass, and `out/design-system.html` exists.
- [ ] **Step 4: Check it in the browser.** Run `npm run dev:next` and open `/design-system`.
  - Check light mode, dark mode, and widths of 1440px, 768px and 375px.
  - Do a keyboard-only pass: Tab through everything, open and close each overlay with the keyboard, and
    check that focus returns.
  - Expected: no horizontal page scroll at 375px, a visible focus ring everywhere, and no console errors.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(ui): design-system review page"`
- [ ] **Step 6: Checkpoint.** Stop and ask the user to review `/design-system` before Task 15.

### Task 15: Navigation model

**Files:**
- Create: `frontend/src/components/layout/nav-config.ts`
- Test: `frontend/src/components/layout/__tests__/nav-config.test.ts`

**Interfaces:**
- Produces: `type NavItem = { label: string; href: string; icon: LucideIcon; showAlertCount?: boolean }`
- Produces: `type NavGroup = { label: string | null; items: NavItem[] }`
- Produces: `getNavigation(opts: { role: "OWNER" | "CASHIER" | null; isPlatformAdmin: boolean }): NavGroup[]`
  - Group order: `null` (Dashboard), Sell (Point of sale `/pos`, Sales & invoices `/sales`), Stock
    (Inventory `/inventory`, Alerts `/alerts` with `showAlertCount: true`), Insights (Analytics
    `/analytics`, Reports `/reports`), Store (Settings `/settings`), and Platform (Admin console `/admin`)
    only when `isPlatformAdmin`.
  - Analytics, Reports and Settings are OWNER only, matching today's `ownerOnly` flags.
  - Groups left empty are removed.
- Produces: `getBreadcrumb(pathname: string, groups: NavGroup[]): { group: string | null; label: string } | null`
  - The longest matching `href` prefix wins. `/dashboard` matches only exactly.

- [ ] **Step 1: Write the failing tests.**

```ts
it("hides owner-only items from cashiers", () => {
  const labels = getNavigation({ role: "CASHIER", isPlatformAdmin: false }).flatMap(g => g.items.map(i => i.label));
  expect(labels).toEqual(["Dashboard", "Point of sale", "Sales & invoices", "Inventory", "Alerts"]);
});
it("drops empty groups", () => { /* cashier result has no "Insights" or "Store" group */ });
it("adds Platform group for admins", () => { /* last group label "Platform", item href "/admin" */ });
it("resolves breadcrumbs by prefix", () => {
  const g = getNavigation({ role: "OWNER", isPlatformAdmin: false });
  expect(getBreadcrumb("/inventory", g)).toEqual({ group: "Stock", label: "Inventory" });
  expect(getBreadcrumb("/dashboard", g)).toEqual({ group: null, label: "Dashboard" });
  expect(getBreadcrumb("/unknown", g)).toBeNull();
});
```

- [ ] **Step 2: Run them and confirm they fail.** Run: `npm test -- nav-config` Expected: FAIL.
- [ ] **Step 3: Implement `getNavigation` and `getBreadcrumb`.**
- [ ] **Step 4: Run the tests and confirm they pass.** Run: `npm test -- nav-config` Expected: 4 passed.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(shell): role-aware navigation model"`

### Task 16: App shell rewrite (phase 2 checkpoint)

**Files:**
- Modify: `frontend/src/components/layout/AppShell.tsx` (full rewrite, same export and props)
- Create: `frontend/src/components/layout/Sidebar.tsx`
- Create: `frontend/src/components/layout/TopBar.tsx`
- Create: `frontend/src/components/layout/AppCommandMenu.tsx`
- Modify: `frontend/src/lib/providers.tsx`: render `<ToastProvider />` inside `Providers`.
- Modify: `frontend/src/lib/api.ts`: `sales.list` params gain `invoice_number?: string`, sent as
  `invoice_number` (the backend `GET /sales` already accepts it).
- Modify: `frontend/scripts/lint-ui-allowlist.json`: remove `AppShell.tsx` and any `components/ui/*` now
  clean.

**Interfaces:**
- Consumes: `getNavigation` and `getBreadcrumb` (Task 15); `useAuth()` (`user`, `activeTenant`,
  `availableTenants`, `switchTenant`, `logout`, `isPlatformAdmin`); `useTheme()` (`theme`, `toggleTheme`);
  `DropdownMenu`, `Drawer`, `Avatar`, `Kbd`, `IconButton`, `Button`, `CommandMenu`,
  `useCommandMenuHotkey`; `api.alerts.list(false)`; `api.products.list({ q, size: 8 })`;
  `api.sales.list({ invoice_number, size: 5 })`.
- Produces: `AppShell({ children }: { children: ReactNode })`, unchanged for all 9 pages that use it.

**Sidebar** (240px, sticky, `bg-surface`, right border):
- The Logo.
- The tenant card: avatar initial, business name, role and plan. When `availableTenants.length > 1` it is
  a DropdownMenu that calls `switchTenant`.
- The nav groups from `getNavigation`:
  - group labels use `text-overline uppercase text-text-muted`;
  - the active item uses `bg-accent-subtle text-accent-text`;
  - Admin console uses the `admin` accent instead of `accent`;
  - Alerts shows the open-alert count from `useQuery({ queryKey: ["stock-alerts", tenantId, "open-count"], queryFn: () => api.alerts.list(false) })`,
    rendered only when it's above 0.
- The user menu at the bottom: Avatar, name and email. Its DropdownMenu has "Light mode"/"Dark mode"
  (whichever isn't active) and "Sign out" (danger).

**TopBar** (48px):
- Breadcrumb from `getBreadcrumb` ("Stock / Inventory").
- A search trigger button showing "Search…" and `<Kbd>Ctrl K</Kbd>`.
- A primary `Open POS` link-button to `/pos`.
- On an `/admin` route, a teal "Platform admin" Badge (`variant="admin"`).
- Below 1024px, the sidebar is hidden and a menu IconButton opens it in `<Drawer side="left">`.

**AppCommandMenu sources:**
1. Pages: items from `getNavigation` (sync).
2. Products: `minQueryLength: 2`, using `api.products.list`. The label is the product name, the hint is
   `sku · ₹price`, and selecting goes to `/inventory?q=<sku>`.
3. Invoices: `minQueryLength: 3`, using `api.sales.list({ invoice_number })`. Results are also filtered on
   the client by `invoice_number.toLowerCase().includes(query)`, because demo mode ignores the param.
   Selecting goes to `/sales?invoice=<invoice_number>`.

The pages don't read these query params yet; phase 4 makes them do so.

**Main:** padding `px-6 py-6`, `xl:px-8`, with no max width.

- [ ] **Step 1: Read the docs.** Read the guides on `usePathname`, `Link` and client components in
  `node_modules/next/dist/docs/01-app/` for Next 16 differences.
- [ ] **Step 2: Implement** Sidebar, TopBar, AppCommandMenu and the AppShell rewrite, then make the
  providers and api changes.
- [ ] **Step 3: Verify the build.** Run: `npm test && npm run lint && npm run lint:ui && npm run build`
  Expected: all pass, and `lint:ui` reports no stale allowlist entries.
- [ ] **Step 4: Check it in the browser in demo mode.**
  - **Owner:** log in with the Rakesh Patel preset. The sidebar shows all 5 groups and the Alerts count.
    The breadcrumb is correct on every page.
  - **Cashier:** log in as Manan Patel. There's no Insights or Store group.
  - **Command menu:** `Ctrl+K` opens it. "atta" lists products, and `Enter` navigates.
  - **Theme and widths:** the theme toggle switches light and dark. At 768px and 375px the menu button
    opens the left drawer and nothing scrolls horizontally.
  - **Admin:** the `admin@stocksense.local` preset shows the Platform group and the teal badge on `/admin`.
  - **Keyboard:** Tab reaches the sidebar, the search, Open POS and the user menu, in that order.
  - **Console:** no errors.
- [ ] **Step 5: Commit.** `git add -A && git commit -m "feat(shell): grouped sidebar, top bar and Ctrl+K command menu"`
- [ ] **Step 6: Checkpoint.** Stop and ask the user to review the navigation. That ends this plan.
  Phases 3–8 get their own plans.
