# MedSwift Pharmacy Network — System Design

How the shipped application is structured today: Next.js App Router, Drizzle ORM, Auth.js v5, COD checkout and Leaflet tracking. Visual tokens and component styling live in `DESIGN.md`; domain terms in `GLOSSARY.md`; architecture decisions in `docs/adr/`.

## 1. Scope

MedSwift is a multi-pharmacy medicine marketplace for Karachi with four authenticated portals and a public storefront:

- **Customer** — search live stock, compare pharmacy offers, build a single-pharmacy basket, COD checkout, track an order, upload a private prescription, review pharmacist notes, and convert an approved prescription into an order.
- **Pharmacy** — per-pharmacy inventory and prices, store status, order queue with legal transitions, prescription review scoped to the assigned pharmacy.
- **Rider** — ready-job pool plus assigned deliveries, accept and complete with ownership checks.
- **Admin** — DB-derived operational metrics and Recharts analytics, pharmacy verification, flags, staff/roles, prescription assignment, audit-log writes with action/actor/entity filters and pagination.

Not yet production: card/wallet payments, dispatch/proof-of-delivery, reservation expiry for legacy pending-payment orders, malware scanning, full retention, and real pharmacy/prescriber verification. See `docs/superpowers/plans/2026-12-08-medswift-real-working-version.md`. `DEMO_MODE=1` is a disposable public prototype and must never hold real patient data.

## 2. Technology stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript `strict` |
| Database | Postgres: Neon in production, embedded PGlite locally/tests |
| ORM / migrations | Drizzle ORM + drizzle-kit; migrations in `drizzle/` |
| Auth | Auth.js v5 (NextAuth beta), JWT sessions, Resend magic links, Google (when configured), signed Bearer JWTs for staff mobile |
| Storage | Private Vercel Blob for prescription files; access-checked download route |
| Email | Resend (magic link + staff OTP); console magic link only outside production |
| Styling | Tailwind CSS v4 mapped to three-layer design tokens, shadcn/ui (Radix) primitives, custom SVG icons; `npm run validate:tokens` |
| Maps | Leaflet + OpenStreetMap tiles, Photon/Nominatim geocoding, OSRM routing with a straight-line fallback |
| Charts | Recharts for admin analytics, styled from semantic CSS tokens |
| Rate limiting | Shared per-IP helper on `/api/auth/*`, `/api/orders`, `/api/prescriptions`; existing per-email OTP limits remain |
| Mobile | Separate Expo Router app in `apps/mobile` / its own repository |

## 3. Directory structure

```text
app/
  layout.tsx, page.tsx, HomeClient.tsx
  account/ admin/ browse/ cart/ checkout/ pharmacy/ portal/ rider/ rx/ sign-in/ sign-up/ track/
  api/
    admin/ auth/ medicines/ offers/ orders/ pharmacy/ prescriptions/ push/ rider/
  globals via src/index.css + src/styles/
src/
  auth.ts auth-guards.ts auth-mobile.ts   authentication and RBAC
  components.tsx icons.tsx data.ts
  db/                                   schema, client, migrations, domain services, seed
  screens/                              presentational components reused by app pages
  styles/                               base/home/screens/portal CSS + tokens/
drizzle/                                ordered migrations, snapshots, journal
tests/                                  node:test unit + PGlite integration tests
docs/                                   ADRs, agent docs, plans, specs
scripts/                                seed, token validation, deploy utilities
public/                                 public assets only
var/                                    local private scratch (not committed)
```

## 4. Request and rendering model

- **Server Components** are the default for pages; data access happens on the server through `src/db/*` services.
- **Client Components** (`'use client'`) handle interaction state (cart, search inputs, checkout, portal forms) and call APIs or Server Actions.
- **Route Handlers** (`app/api/**/route.ts`) expose JSON/multipart APIs for the web client and the mobile app.
- **Server Actions** (`'use server'`) back admin, pharmacy and rider forms; they re-validate the caller on the server and are not a trust boundary by themselves.
- No state-management library: the cart lives in React context (`app/providers.tsx`) persisted to localStorage; server data is fetched per route.

## 5. Authentication and authorization

- Auth.js v5 with the Drizzle adapter. `signIn` callback: a known staff email keeps its staff role; any other verified email becomes a `customer` (`ensureCustomer`).
- JWT session carries `role`, `pharmacyId`, `riderId` for 12 hours. Pages use `requireRole`/`auth()`; API routes use `requireApiRole`; Server Actions use `assertRole`.
- **The `staff` table is the sole source of truth** for `pharmacy`, `rider` and `admin`. `src/auth-guards.ts` re-reads staff from the database on each privileged check and rejects removed/demoted staff and stale tenant ids.
- Mobile staff sign in with a one-time emailed code (`/api/auth/mobile/code` → `/api/auth/mobile/token`) yielding a 12-hour signed Bearer JWT (`src/auth-mobile.ts`); `AUTH_SECRET` is required.
- Role-first sign-in (`/sign-in`, `/sign-up`) stores the chosen intent (`customer`/`pharmacy`/`rider`) in a short-lived cookie; `/portal` routes the verified user to `/pharmacy`, `/rider`, `/admin`, or the relevant onboarding page. Admin is never self-signup.
- Customers can browse as guests; order attribution always comes from the authenticated caller, never the request body.

## 6. Data model (Drizzle)

Auth.js tables: `user`, `account`, `session`, `verificationToken`.

Commerce tables:

| Table | Purpose |
|---|---|
| `medicines` | Catalogue master data (brand, salt, strength, form, pack, category, Rx flag) |
| `pharmacies` | Verified stores, area, address, open/hours, distances, licence/commission/strike fields |
| `stock_entries` | Per-pharmacy price + quantity (composite PK pharmacy+medicine), expiry |
| `orders` | One-pharmacy order, status, totals, track token, assignment and payment/audit fields |
| `order_lines` | Order items with the price captured at checkout |
| `idempotency_keys` | Durable `(caller_scope, key)` replay protection with request hash |
| `prescriptions` | Private Rx record: owner, status, notes, alternatives, reviewer, assignment, order link |
| `prescription_documents` | Demo-mode private document bytes (no public URL) |
| `customers`, `staff` | Customer profiles and role allowlist |
| `verifications`, `rider_applications`, `riders` | Partner onboarding and approval |
| `customer_addresses`, `promo_codes`, `notifications`, `quality_reports`, `inventory_movements`, `search_misses` | Phase 1 platform tables |
| `audit_log` | Append-only record of sensitive actions |

Constraints worth knowing: `stock_entries.qty >= 0`, `order_lines.qty > 0`, unique `order_lines(order_id, medicine_id)`, unique idempotency scope, indexes on order/customer/status columns.

## 7. Order lifecycle

`ORDER_STATES` (`src/data.ts`), stored as an integer:

```text
0 Order placed → 1 Pharmacy matched → 2 Pharmacy accepted → 3 Ready for pickup → 4 Out for delivery → 5 Delivered
```

`src/db/orders.ts` owns the invariants:

- `createOrder` runs in a transaction: verifies the pharmacy is open and verified, merges duplicate lines, prices from the live shelf (client prices ignored), conditionally decrements stock (`qty >= n`), and creates order + lines.
- `placeOrderOnce` adds durable idempotency: a Postgres advisory lock per `(caller, key)`, a stored SHA-256 request hash, replay of the original order, `409` on body mismatch, expiry handling.
- `pharmacyAction` enforces legal transitions (`accept`, `ready`, `complete`, `reject`) and, on reject, atomically restores stock and re-routes the same medicine to another open + verified pharmacy when one can fulfil it; otherwise it leaves the order unfulfilled.
- `riderAccept`/`riderAdvance` require the assigned `riderId`.

## 8. Prescriptions

- Upload (`POST /api/prescriptions`): 10 MB cap, magic-byte type detection (JPEG/PNG/WebP/PDF), private storage only, audit entry.
- Read (`GET /api/prescriptions/[id]/file`): owner, assigned pharmacy, or admin only; `attachment`, `nosniff`, no-store.
- Review (pharmacy/admin): assigned-pharmacy scope, pending-only, reviewer + timestamp + reason; order linking is a separate validated atomic route.

## 9. Security posture

Server-side RBAC with live staff checks; tenant-scoped reads and writes; ownership checked before mutation; conditional/transactional stock updates; private prescription storage; idempotent checkout; secrets only in environment variables; no public uploads. Open items: durable rate limiting/CSRF middleware, malware scanning, full audit coverage, retention policy, and live Neon concurrency tests (see plan).

## 10. Environment and deployment

Required production names: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST`, `AUTH_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN`; optional `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `DEMO_MODE`, `ALLOW_PROD_SEED`. Values are never committed. Deploy is Vercel + Neon; migrations run with `npm run db:migrate` before deploy. CI runs token validation, typecheck, lint, tests and build.

## 11. Traceability

| Concern | Files |
|---|---|
| Routes and pages | `app/**` |
| API | `app/api/**/route.ts` |
| Server Actions | `app/{admin,pharmacy,rider}/actions*.ts`, `app/sign-in/actions.ts` |
| Auth / RBAC | `src/auth.ts`, `src/auth-guards.ts`, `src/auth-mobile.ts` |
| Domain services | `src/db/orders.ts`, `prescriptions.ts`, `queries.ts`, `admin.ts`, `customers.ts`, `staff.ts`, `metrics.ts`, `audit.ts`, `files.ts` |
| Schema / migrations | `src/db/schema.ts`, `drizzle/`, `drizzle.config.ts` |
| Tests | `tests/*.test.mjs` |
| Deployment | Vercel + Neon, `scripts/`, `.github/workflows/ci.yml` |

Legacy presentational files under `src/screens/` (Home, Search, Pharmacy, Rider, Admin) remain for shared UI; they no longer own application state.
