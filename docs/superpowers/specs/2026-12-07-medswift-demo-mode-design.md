# MedSwift Public Demo Mode Design

> Status: awaiting approval. No product code has been changed for this request.

**Goal:** make the live site usable end-to-end without external credentials, by switching MedSwift into a clearly labelled public demo mode.

**Why:** the production deployment has working routes, real Drizzle data access, and all four portals, but `RESEND_API_KEY`, `EMAIL_FROM`, and `BLOB_READ_WRITE_TOKEN` are not configured on Vercel. Without them, magic-link sign-in, mobile staff OTP, and prescription upload return 503. A demo mode removes those external dependencies while keeping real backend behaviour.

## Approaches considered

1. **Demo mode flag in the existing app (chosen).** `DEMO_MODE=1` on Vercel swaps only the credential-dependent boundaries: sign-in, staff OTP, and prescription storage. All real pages, APIs, RBAC, stock reservations, order state machine, metrics, and mobile API clients stay as they are. Lowest duplication and drift.
2. **Separate demo app.** Cleaner isolation but duplicates routes/components and would need its own deployment; rejected because the existing app already works and the user asked to replace the live site.
3. **Ask for credentials instead.** Not a prototype and blocked on accounts the user has not supplied; rejected.

## Goals

- Every journey works on the live URL: customer browse/cart/checkout/track, Rx upload and pharmacist review, pharmacy stock/order actions, rider delivery, admin verification/metrics/staff.
- Sign-in works with one click for four demo roles: customer, pharmacy, rider, admin.
- Mobile staff sign-in works via a demo code endpoint; mobile customers continue browsing/ordering as guests.
- Prescription documents stay private; no public `/uploads` URLs.
- UI states plainly that the site is a demo: no real email delivery, no real payments, no real verification.

## Non-goals / anti-goals

- No real payment provider, no card/wallet charges, no real delivery notifications, no EAS build.
- No fake metrics: all numbers still come from the database.
- No destruction of existing production data; no global DB reset endpoint.
- No pretending demo identities are verified accounts or licensed professionals.

## Constraints

- Vercel has no writable persistent filesystem; no Blob token. Demo file storage must therefore be in Postgres.
- Existing Neon database is shared; demo mode will not wipe or replace it.
- Keep Next.js 16, Drizzle, Auth.js v5, three-layer CSS tokens, custom SVG icons, `tabular-nums`, and `npm run validate:tokens`.
- No new UI/icon/CSS dependencies.

## Design

### 1. Configuration
- Add `DEMO_MODE` as a plain Vercel env var set to `1` (not secret).
- Existing `AUTH_SECRET` and `DATABASE_URL` remain required; `RESEND_API_KEY`/`EMAIL_FROM`/`BLOB_READ_WRITE_TOKEN` remain unset.

### 2. Web sign-in (`src/auth.ts`, `app/sign-in/page.tsx`)
- In demo mode add a Credentials provider `demo` accepting a demo email (`customer@demo.medswift.test`, `pharmacy@demo.medswift.test`, `rider@demo.medswift.test`, `admin@demo.medswift.test`).
- `signIn` callback keeps the current allowlist mapping: seeded staff emails get their staff role; any other email becomes a customer.
- Sign-in page shows four labelled buttons and calls `signIn('demo', { email })`. Outside demo mode it keeps the magic-link form.
- Session remains JWT; `assertRole`/`requireApiRole` still re-read staff from the DB. Demo roles therefore have the same real permissions as production roles.

### 3. Mobile staff OTP (`app/api/auth/mobile/*`)
- Demo mode: `POST /api/auth/mobile/code` returns a generated 6-digit code in the JSON response for allowlisted staff, with the existing rate limits. `POST /api/auth/mobile/token` exchanges it exactly as today.
- Outside demo mode: keep the current 503 when Resend is unconfigured and never return a code.
- Mobile `src/api/auth.ts` and sign-in screen already tolerate `res.code`; no change needed beyond the response.

### 4. Private prescription storage (`src/db/schema.ts`, new migration, `app/api/prescriptions/*`)
- Add table `prescription_documents(id text PK references prescriptions.id, content text not null, content_type text not null, created_at timestamp default now)`.
- In demo mode, upload stores base64 bytes in this table instead of Blob or a local file; `prescriptions.url` becomes `db:<id>`.
- `GET /api/prescriptions/[id]/file` resolves `db:` references from the table, preserving the existing owner/reviewer-only authorization, `attachment`, `nosniff`, and `no-store` headers.
- Production path (Blob + `BLOB_READ_WRITE_TOKEN`) stays unchanged when `DEMO_MODE` is off.

### 5. Demo data and navigation
- Existing seed data already provides medicines, pharmacies, stock and staff. No new seed script needed.
- Add a small "Demo mode" badge on public pages and sign-in, using existing tokens/styles.
- `/rx` upload and `/account` review work through the same APIs; no fake content is inserted.
- No DB reset button; users can clear their local basket.

### 6. Deployment
- Set `DEMO_MODE=1` on Vercel production, deploy, and smoke-test all routes plus the four sign-in roles.
- Keep the previous commits intact; demo mode is additive and reversible by removing the env var.

## Builder-check resolutions (my calls)

- `DEMO_MODE === '1'` is on; any other value is off.
- Demo staff identities use the **already-seeded** `pharmacy@medswift.local`, `rider@medswift.local`, and `admin@medswift.local`. The customer button uses `customer@demo.medswift.test`; Auth.js creates that customer row on first sign-in. This avoids new DB seed writes.
- `app/sign-in/page.tsx` becomes a thin server component that reads `DEMO_MODE` and passes a boolean to a client child. No public env var is needed, and the client bundle cannot accidentally expose the flag.
- I will apply the new migration to the shared Neon DB with the existing `DATABASE_URL` before deploying, as in the previous live change.
- The demo branch in `POST /api/auth/mobile/code` runs before the Resend configuration check and returns the generated code only when `DEMO_MODE` is on. The "never return the code" comment is narrowed to production mode.
- `prescriptions.url = db:<id>` is written after the prescription row is inserted, so the new document-table FK is satisfied.

## Data-safety note

Before writing this design I queried only aggregate counts on the shared Neon DB: 0 orders, 0 prescriptions, 1 customer (gmail domain), 0 audit rows. There is no order or prescription data to expose through public demo staff logins. This is accepted for the temporary demo; the site must be labelled clearly and restored to credential-gated mode before any real customer data is handled.

## Risks
- Demo staff credentials are public: anyone can act as pharmacy/rider/admin on the shared demo data. That is the point of a demo, but the site must be clearly labelled and must not be used for real customer data.
- Demo prescription files are stored in the shared Postgres database; keep sizes within the existing 10 MB limit and never expose the table publicly.
- Removing `DEMO_MODE` later returns the site to the credential-gated production behaviour.
