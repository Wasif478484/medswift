# MedSwift Pharmacy Network

Multi-pharmacy medicine marketplace for Karachi: customer storefront + checkout + order tracking, private prescription intake + pharmacist review, pharmacy inventory + fulfilment, rider delivery, admin verification + operations. Built as a **modular monolith**, not a static prototype.

## Live URL

https://medswift-pharmacy-network.vercel.app

**Repo:** https://github.com/Wasif478484/medswift

**Mobile repo:** https://github.com/Wasif478484/medswift-mobile

## Screenshots & demo GIF

- [`docs/demo/medswift-demo.mp4`](docs/demo/medswift-demo.mp4): short customer-journey demo covering home, live stock search, medicine detail, COD checkout and role-first sign-in.
- [`docs/demo/linkedin-post.md`](docs/demo/linkedin-post.md): caption and storyboard used for the LinkedIn demo post.

> **Production readiness:** a working prototype, not yet a real-world medicine dispensing platform. Current checkout is **COD-only**; demo mode exists for disposable data; real payment provider, real pharmacy/prescriber verification, full reservation expiry, complete dispatch + proof-of-delivery, production observability, retention, legal/clinical/regulatory review, and more are tracked in `docs/superpowers/plans/2026-12-08-medswift-real-working-version.md`. Never use it for real patient data.

---

## Technology

- **Framework:** Next.js 16 App Router + React 19 + TypeScript `strict`
- **Database:** Postgres — Neon production; embedded **PGlite** locally + tests
- **ORM + migrations:** Drizzle ORM + drizzle-kit; `drizzle/`
- **Auth:** Auth.js v5 JWT + verified email magic links + Drizzle adapter; signed mobile Bearer JWT for allowlisted staff
- **Roles:** `customer`, `pharmacy`, `rider`, `admin`; live staff checks + tenant scope on server; no client-only authorization
- **Storage:** private **Vercel Blob** prescription files in real mode; demo-mode Postgres documents; no public uploads. Prescription content is served only through an access-checked route.
- **Email:** Resend magic-link sign-in + staff OTP when configured; safe fallbacks are not real delivery; order/prescription notification sending remains future work
- **UI:** Tailwind CSS v4 mapped to clinical light/dark tokens (`primitives.css` → `semantic.css` → `components.css`), shadcn/ui primitives on Radix, Recharts for admin analytics, custom SVG icons, `tabular-nums`, `npm run validate:tokens`
- **Mobile:** separate Expo Router repo; additive API contracts in `app/api/**`, `apps` work not inside this repo

## Core journeys

### Customer
- Area + live stock + medicine search + filters + sorting + pharmacy filtering; offers across pharmacies can be compared by price/stock/distance/ETA; `/api/medicines/suggest` backend; autocomplete UI + detail pages remain future work
- One-pharmacy persistent basket; observed-stock quantity cap; server-side price + stock revalidation; prescription checks + expiry checks remain future work
- **COD checkout**; server-side price/stock/total recalculation; stable `Idempotency-Key`; **durable database replay** for repeated key + caller + canonical body; no duplicate order + no double stock decrement; request mismatch → `409`
- Order tracking with real status + token; no arbitrary customer advancement
- Private prescription upload (JPG/PNG/WebP/PDF, max 10 MB; byte sniffing); customer can see own status + notes + alternatives
- **Approved-Rx conversion:** approved + unlinked own prescription → choose real in-stock medicine + quantity + verified pharmacy at one pharmacy; no automatic medicine substitution; order linkage; verifying that the chosen medicine + quantity match the prescription remains future work
- Sign in with verified email; customers can browse guest but real prescription features need appropriate auth

### Pharmacy
- Per-pharmacy medicine price + qty; store status; low-stock view; verified + open status used for customer matching
- Order queue: accept / reject / ready / handover with legal transitions
- Reject **re-routes the whole order to another verified + open pharmacy with enough stock for the same medicine**, restoring + reserving stock atomically when possible; no silent substitution; no-eligible case left safely unfulfilled
- Scoped prescription review; private document viewer; notes + alternatives + rejection reason + reviewer + timestamps; assigned-only reads/writes
- `assignedPharmacyId`, `reviewedBy`, `reviewedAt`, `rejectionReason`, `orderId` on prescriptions

### Rider
- Shared unassigned ready jobs + jobs assigned to caller; accept + mark delivered; assignment + legal transition checks; no cross-rider access; no arbitrary status advance

### Admin
- Platform metrics from DB; real operational counts; verification review + changes + approve; flag resolution; staff add/remove/role; pharmacy + rider + pharmacy scope fields; Rx assignment; re-route + order + prescription + inventory inspection
- `audit_log` records key authentication, prescription, order, inventory + admin actions; the admin audit viewer filters by action, actor email and entity type with pagination; full audit coverage is not claimed

### Authentication + roles
Seeded **local demo** staff only:
- `pharmacy@medswift.local`
- `rider@medswift.local`
- `admin@medswift.local`
- `pharmacy@medswift.local` pharmacy id `amin`, rider id `rider-1`, pharmacy + rider + admin seeded

In development magic links + mobile codes are printed/shown for local testing. In production configure real Resend + verified sender + real staff; do not rely on seeded `@medswift.local` addresses.

### `DEMO_MODE`
`DEMO_MODE=1` is a **reversible disposable prototype**, **not** the real working version. It enables public one-click demo roles, demo OTP, and private Postgres document fallback; anyone can act as staff. Never enable it with real customer/prescription/payment data. Use `DEMO_MODE=0`, remove the env var, or redeploy with it off. `.env.example` uses `DEMO_MODE=0`. Real version requires `RESEND_API_KEY`, `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN`, real verified staff + customers + pharmacy, and no public demo logins.

---

## Repository structure

```text
app/                    Next.js routes + Server Actions + customer/portal pages
app/api/                API route handlers
app/account/            customer orders + prescriptions + approved-Rx conversion
app/admin/              admin verification + metrics + staff + audit workflows
app/browse/             live search + filtering + offers
app/cart/               persistent single-pharmacy basket
app/checkout/           COD checkout + idempotency + Rx linkage
app/pharmacy/           pharmacy orders + inventory + Rx review + store
app/rider/              rider jobs + delivery
app/rx/                 private prescription upload
app/track/              order tracking
app/sign-in/            verified customer + staff sign-in; demo switch
src/db/                 Drizzle schema + transactional services + seed + migration + tests helpers
src/auth*.ts            Auth.js + RBAC + mobile Bearer JWT
src/styles/tokens/      three-layer design tokens; never hardcode colours
src/components.tsx      shared UI; app/* uses reusable components where possible
src/icons.tsx           custom SVG icons
src/data.ts             shared constants + types + formatting
drizzle/                ordered migrations + snapshots + journal
tests/                  unit + PGlite integration + token + smoke tests
docs/                   ADRs + domain docs + plans + specifications
scripts/                seed + token + deploy utilities
public/                 public assets only; no prescription uploads
var/                    local private temporary files; not served + not committed
```

Shared contracts, schema, migrations, auth, payment (when added), package manifests, root config, shared tokens are **lead-maintained**; avoid parallel edits.

---

## Local setup

Requirements: **Node.js 24 LTS**, npm, Git. PowerShell shown; adapt paths for macOS/Linux.

```powershell
git clone https://github.com/Wasif478484/medswift.git
cd medswift-pharmacy-network        # use actual checkout directory
npm install
Copy-Item .env.example .env.local   # Windows; on Unix: cp .env.example .env.local
```

Replace placeholders in `.env.local` using the variable names below. Blank `DATABASE_URL` uses PGlite under `.pgdata`. `AUTH_SECRET` is required for real auth + mobile token verification; use a long random value, never commit it. Set `AUTH_TRUST_HOST=true` and `AUTH_URL=http://localhost:3000`. Keep `DEMO_MODE=0`. Google sign-in needs `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. Email sign-in and staff OTP need `RESEND_API_KEY` plus a verified `EMAIL_FROM`. Production private prescription storage needs `BLOB_READ_WRITE_TOKEN`.

```powershell
npm run dev
```

Open http://localhost:3000. Blank `DATABASE_URL` uses PGlite under `.pgdata`, which migrates + seeds itself on first request. Do **not** run `npm run db:migrate` without `DATABASE_URL`; `drizzle-kit` needs a reachable Postgres URL.

For an explicitly migrated local/staging **Postgres** database:

```powershell
$env:DATABASE_URL = 'postgresql://...'   # your disposable staging URL; never print shared secrets
npm run db:migrate
npm run db:seed
```

Seeding existing data uses no-conflict inserts; do not reset production. Production seeding requires `ALLOW_PROD_SEED=1` **and** separate explicit confirmation; never run against real customer data.

## Commands

```powershell
npm run dev              # Next.js development server
npm run build            # validate tokens + production build
npm run start            # serve a production build
npm test                 # unit + PGlite integration tests
npm run test:smoke       # route smoke test; start npm run dev separately
npm run validate:tokens  # design-token + hardcoded colour check
npm run lint             # oxlint
npx tsc -b               # TypeScript typecheck
npm run db:generate      # generate Drizzle migration from schema
npm run db:migrate       # apply migrations to DATABASE_URL
npm run db:seed          # seed medicines + pharmacies + safe demo/staff baseline
```

### Full local verification

```powershell
npm run validate:tokens
npx tsc -b
npm run lint
npm test
npm run build
```

With dev server running, `npm run test:smoke`. Remove generated `tsconfig.tsbuildinfo` if present before committing. Do not commit `.env.local`, `.pgdata`, `.next`, `node_modules`, `var`, `public/uploads`, test data, screenshots containing PHI, or secrets.

## Environment variable names (values never committed)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres in production; blank = local PGlite |
| `AUTH_SECRET` | Auth.js + mobile token HMAC secret; required |
| `AUTH_URL` | canonical app URL; avoid spoofed hosts |
| `AUTH_TRUST_HOST` | trust proxy host only in a verified production proxy; not wildcard |
| `AUTH_GOOGLE_ID` | Google OAuth client ID for “Continue with Google” |
| `AUTH_GOOGLE_SECRET` | Google OAuth client secret |
| `RESEND_API_KEY` | verified email provider key |
| `EMAIL_FROM` | verified sender identity |
| `BLOB_READ_WRITE_TOKEN` | private Vercel Blob token for prescription storage |
| `DEMO_MODE` | `1` temporary disposable demo; `0`/unset real mode |
| `ALLOW_PROD_SEED` | explicit production seeding guard; not a reset |
| `EXPO_PUBLIC_API_URL` | mobile API base (mobile repo) |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | optional/real push + EAS project id (mobile repo) |
| `EXPO_TOKEN` | CI-only EAS token; never print/commit |

No real payment provider is configured. When selected, add only documented provider env names; no credentials in source, logs, commits, screenshots, or agent output.

## Deploy (explicit authorization required)

1. Build + test locally; create backup; verify migration on staging.
2. Configure secrets in Vercel + GitHub, not `.env` files.
3. Run `npm run db:migrate` against target Postgres first; then deploy web.
4. Re-run smoke + authenticated customer/pharmacy/pharmacist/rider/admin journeys + real private Rx + order + re-routing + idempotency + audit + payment when implemented.
5. Do not run production `db:seed`, `git push`, `vercel --prod`, `eas build`, or migration without explicit authorization.

The checked-in **CI** workflow runs tokens + TypeScript + lint + tests + build on push/PR; it does not deploy.

## Contributing + security

See `CONTRIBUTING.md`, `SECURITY.md`, `docs/adr/`, `GLOSSARY.md`, `SYSTEM_DESIGN.md`, `DESIGN.md`, `AGENTS.md`, `CLAUDE.md`. Report vulnerabilities privately. No claim of healthcare, pharmacy, payment, privacy, security, or regulatory compliance without qualified professional verification.
