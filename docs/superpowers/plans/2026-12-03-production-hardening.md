# MedSwift Production Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use subagent-driven development with one fresh implementer per task and a review before merge. Steps use `- [ ]` checkboxes.
> User instructions override skill defaults: execute in the current repository on `main` with local commits; **never push or deploy** without explicit authorization.

**Goal:** make MedSwift a genuinely working, safe multi-pharmacy platform by closing the P0 correctness/security gaps found in reconnaissance and finishing the highest-value P1 product flows.

**Architecture:** modular monolith: Next.js 16 App Router + TypeScript, Drizzle ORM over Neon Postgres (production) / PGlite (local/test), Auth.js v5 cookie sessions + short-lived signed mobile Bearer JWTs, Vercel Blob for private prescription files. Lead owns shared schema/migrations/driver/contracts; specialists own disjoint page/API modules.

**Tech Stack:** Next 16, React 19, Drizzle 0.45, `@neondatabase/serverless` Pool + `drizzle-orm/neon-serverless`, Auth.js v5, `jose`, Resend, Vercel Blob, Expo Router (mobile). No new UI/CSS/icon dependencies.

**Spec:** the user's mission brief (this session) + `SYSTEM_DESIGN.md`, `DESIGN.md`, `docs/adr/*`.

## Global Constraints

- Never push, deploy, rotate production credentials, or run destructive production commands.
- Preserve existing routes, three-layer CSS tokens, `npm run validate:tokens`, custom SVG icons, `tabular-nums`, and calm clinical UI. No CSS frameworks, icon packs, fake data, fake metrics, or "demo" copy presented as real.
- Drizzle migrations must stay ordered and safe for both Neon and PGlite; no agent edits schema/migrations directly — request from lead.
- Backend-only authorization and validation; frontend checks are cosmetic only.
- Never expose prescription documents publicly; no automatic medicine substitution.
- No card data storage; no invented payment success.
- Verification for every task: `npm run validate:tokens`, `npx tsc -b`, `npm run lint`, `npm test`, `npm run build` (plus mobile `typecheck`/`lint` where mobile files change).

## Review Focus

- Concurrent last-unit stock: two checkouts must not oversell — pinned by PGlite test with conditional update.
- Guest order tracking by sequential id: must not expose another customer's medicines — pinned by unauthenticated GET rejection + `trackToken` test.
- Client-supplied price/negative qty: server must price from `stock_entries` and reject non-positive qty — pinned by integration test.
- Forged mobile staff token from bare email: must require a one-time emailed code — pinned by auth tests.
- Prescription URL/MIME: no public static file, no HTML execution, no cross-pharmacy PHI — pinned by storage/ownership tests.

## Priority classification

**P0 (must fix):** Neon transaction driver; server-side pricing/qty + atomic stock; public order IDOR; forged staff token; public prescription files; cross-tenant Rx visibility; stable web checkout idempotency key; private migration path.

**P1:** pharmacy assignment/reviewer identity/audit log; rider assignment + legal transitions; offers filtering (open pharmacies, real stock, expiry); search autocomplete from live offers; track `?id=` handling; consistent chrome + a11y.

**P2:** dashboards with real metrics; low-stock/expiry alerts; bulk import boundary; mobile parity; documentation refresh.

**P3:** performance measurement, N+1 reduction, caching. Explicitly deferred: payment provider integration (no credentials), malware scanning, OTP proof-of-delivery, regulation compliance sign-off.

## File ownership map

- **Lead:** `src/db/schema.ts`, `drizzle/**`, `src/db/client.ts`, `src/db/types.ts`, `src/db/orders.ts`, `src/db/migrate.ts`, `package.json`, `next.config.ts`, integration tests in `tests/*`.
- **Agent 3 (Security):** `app/api/auth/**`, `app/api/prescriptions/**`, `src/auth-mobile.ts`, `src/db/prescriptions.ts`, `src/db/security.ts` (new).
- **Agent 1 (Customer frontend):** `app/checkout/page.tsx`, `app/track/page.tsx`, `app/cart/page.tsx`, `app/providers.tsx`, `app/rx/page.tsx`, `app/sign-in/page.tsx`, `app/browse/BrowseView.tsx`, `app/browse/page.tsx`, `src/screens/Search.tsx`, `app/layout.tsx`, `src/components.tsx`, `src/styles/**` (only if unavoidable, tokens preserved).
- **Agent 2 (Catalogue):** `src/db/queries.ts`, `app/api/offers/**`, `app/api/medicines/**` (new).
- **Agent 4 (Orders/delivery APIs):** `app/api/orders/**`, `app/api/rider/**`, `app/rider/**`, `src/db/order-access.ts` (new helpers only).
- **Agent 5 (Operations):** `app/admin/**`, `app/pharmacy/**`, `src/db/metrics.ts`, `src/db/admin.ts`.
- **Agent 6 (QA):** read-only baseline already delivered; final independent diff review after integration.
- **Mobile:** no parallel editor; lead applies small contract updates (`apps/mobile/**`) after backend stabilises.

## Shared contracts established by lead (do not redefine)

- `createOrder(db, { pharmacyId, area, payment, customerEmail?, lines: { medicineId: string; qty: number; price?: number }[] })` — ignores `price`, validates integer `qty > 0`, looks up live `stock_entries.price` inside the transaction, merges duplicate lines, conditional stock update, returns order incl. `trackToken`.
- `getOrder(db, id)` — returns order fields plus `trackToken` and `riderId`; never returns `customerEmail`.
- `GET /api/orders/[id]` — authenticated owner or staff, OR `?token=<trackToken>`; otherwise 401.
- `POST /api/orders/[id]` — staff-only, explicit `action` with legal transition validation.
- Mobile token exchange: `POST /api/auth/mobile/code {email}` then `POST /api/auth/mobile/token {email, code}`; bare-email token minting removed.
- Prescription reads/mutations: `assignedPharmacyId` required for pharmacy scope; reviewer identity + timestamp recorded; document served only by `GET /api/prescriptions/[id]/file` with ownership check.

## Tasks

### Task L1 — Schema, migrations, production driver and core order integrity (lead, blocking)

Files: `src/db/schema.ts`, `drizzle/0009_*.sql` (generated), `src/db/client.ts`, `src/db/types.ts`, `src/db/orders.ts`, `package.json`, `tests/orders.test.mjs`, `tests/idempotency.test.mjs`.

- [ ] Add indexes/checks: `orders(customer_email, placed_at)`, `orders(status)`, `orders(pharmacy_id)`, `order_lines(order_id)`, `prescriptions(customer_email)`, `prescriptions(status)`, `stock_entries(expiry)`; unique `orders.track_token`; checks `qty >= 0`, `price >= 0`.
- [ ] Add columns: `orders.track_token`, `orders.rider_id`; `prescriptions.assigned_pharmacy_id`, `reviewed_by`, `reviewed_at`, `rejection_reason`; `audit_log` table (append-only).
- [ ] Generate migration via `npx drizzle-kit generate`; add `db:migrate` script; keep PGlite migrator working.
- [ ] Replace Neon HTTP driver with pooled `drizzle-orm/neon-serverless` so `db.transaction()` works in production; update `Db` union.
- [ ] Rework `createOrder` to the contract above; guard `pharmacyAction` reject with status + ownership-safe re-reservation; add `riderId` assignment and legal transition checks.
- [ ] Tests: price tampering ignored, non-positive qty rejected, duplicate lines merged, conditional stock update concurrent test, trackToken present, legal-transition rejection.
- [ ] Verify all web gates; commit.

### Task A3 — Mobile token proof + private prescriptions (Agent 3, after L1)

Files per ownership map. Deliver OTP exchange using `verificationToken` table (Resend when configured, console only in dev), private Blob/local-private storage, owner-checked file route, MIME sniff, pharmacy-scoped Rx reads and reviewer identity, audit writes. Tests: auth + prescription privacy. Report permission matrix and residual risks.

### Task A1 — Customer frontend correctness and a11y (Agent 1, after L1)

Honour `/track?id=&token=`, stable checkout idempotency key from order draft, surface real errors/loading/empty states, debounced search + URL state, in-place offer detail using fetched fields, label cart controls, live regions, consistent public chrome, remove dead duplicate UI. No fake data. Tests: manual route verification + a11y notes.

### Task A2 — Catalogue/inventory backend (Agent 2, after L1)

Filter offers to open/verified pharmacies with qty > 0, escape `ilike` wildcards, validate query params, add suggestion endpoint from live offers, optional pagination. Tests for filtering/suggestions.

### Task A4 — Order/delivery APIs and state machine (Agent 4, after L1)

Use lead contract for token-scoped GET and explicit staff transitions; rider assignment via `riderId`; remove arbitrary `advanceOrder` from public API; tests for 401/403, legal transitions, rider ownership.

### Task A5 — Operations dashboards (Agent 5, after L1)

Real metrics only; pharmacy stock/store/profile from existing APIs; Rx review shows reviewer/time/reason; admin verification status preserved (no delete); partner screens wired to real endpoints. Tests for metrics/admin actions.

### Task A6 — Final independent review (Agent 6, after integration)

Inspect actual diffs, test output, and unresolved P0s. Return ranked findings with file:line and repro steps. Fix all Critical/High or document risk.

## Integration sequence

1. L1 → verify → commit.
2. A3 ∥ A1 ∥ A2 ∥ A4 ∥ A5 (disjoint owners) → review each diff → integrate → verify.
3. Lead updates mobile contracts (track token, auth code) → mobile typecheck/lint.
4. A6 final review → fix Critical/High → final report.
5. **No push/deploy** until explicitly authorized.
