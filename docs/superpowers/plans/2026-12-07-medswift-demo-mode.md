# MedSwift Public Demo Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use subagent-driven development or executing-plans. Steps use `- [ ]` checkboxes.

**Goal:** make the live Vercel site fully usable without Resend/Blob credentials by enabling a clearly labelled in-app demo mode.

**Architecture:** additive `DEMO_MODE === '1'` branches at three boundaries (Auth.js sign-in, mobile OTP, prescription file storage). All real pages, APIs, RBAC, Drizzle transactions, and order logic stay unchanged. Demo prescription bytes are stored privately in Postgres because Vercel has no persistent filesystem and no Blob token.

**Tech Stack:** Next.js 16, Auth.js v5 Credentials + JWT, Drizzle/Neon Postgres, existing token CSS. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-07-medswift-demo-mode-design.md` (approved).

## Global Constraints

- `DEMO_MODE === '1'` is the only switch; off preserves current credential-gated behaviour.
- Demo staff emails: `pharmacy@medswift.local`, `rider@medswift.local`, `admin@medswift.local`; customer: `customer@demo.medswift.test`.
- No fake metrics, no card/wallet payments, no public prescription URLs, no schema destruction.
- Verify with `npm run validate:tokens`, `npx tsc -b`, `npm run lint`, `npm test`, `npm run build`; mobile `typecheck`/`lint` if touched.
- Do not print secret values. Apply migration to Neon before deploy.

## Task 1 — Private demo prescription storage

Files: `src/db/schema.ts`, `drizzle/0010_*.sql` (generated), `src/db/prescriptions.ts`, `app/api/prescriptions/route.ts`, `app/api/prescriptions/[id]/file/route.ts`, `tests/demo.test.mjs`.

- [ ] Add `prescriptionDocuments` table (`id` FK → prescriptions.id, base64 `content`, `content_type`, `created_at`) and export it; generate migration via `npx drizzle-kit generate`.
- [ ] Add `savePrescriptionDocument(db,id,base64,contentType)` and `getPrescriptionDocument(db,id)` to `src/db/prescriptions.ts`.
- [ ] In `POST /api/prescriptions`: when `DEMO_MODE === '1'` and no Blob token, insert the prescription row first, then store base64 bytes in the new table and set `url = db:<id>`. Keep magic-byte sniffing, 10 MB cap, and audit.
- [ ] In `GET /api/prescriptions/[id]/file`: resolve `db:` URLs from the table before the `local:`/Blob branches; keep existing owner/reviewer authorization and headers.
- [ ] Test: demo document stored/retrieved, non-owner denied, `db:` reference is not a public URL.

## Task 2 — Demo web sign-in

Files: `src/auth.ts`, `app/sign-in/page.tsx`, `app/sign-in/SignInView.tsx` (new).

- [ ] In demo mode add a Credentials provider `demo` whose `authorize` accepts only the four known demo emails; other emails rejected.
- [ ] Keep existing `signIn`/`jwt`/`session` callbacks: seeded staff keep staff roles; customer email becomes a customer via `ensureCustomer`.
- [ ] Convert `app/sign-in/page.tsx` into a server wrapper with `dynamic = 'force-dynamic'` passing `demo={process.env.DEMO_MODE === '1'}` to a new client child.
- [ ] Client child: magic-link form off-demo; four labelled one-click role buttons on demo, calling `signIn('demo', { email, redirect: false })`. Visible "Demo mode" notice.
- [ ] Test/build check: `/api/auth/providers` includes `demo` only in demo mode.

## Task 3 — Demo mobile OTP

Files: `app/api/auth/mobile/code/route.ts`, `tests/demo.test.mjs`.

- [ ] After allowlist/rate-limit checks and before the Resend check, if `DEMO_MODE === '1'`: rotate the code with the same transaction, audit it, and return `{ ok: true, sent: false, code }`.
- [ ] Narrow the "never return the code" comment to production mode.
- [ ] Test: demo code returned and single-use token exchange works; non-demo still 503 without Resend.

## Task 4 — Demo labelling and deployment

Files: `app/layout.tsx` (or a small new component), Vercel env, Neon DB.

- [ ] Show a compact "Demo mode — no real email/payments" banner on public pages when `DEMO_MODE === '1'`, using existing tokens/classes.
- [ ] Apply the generated migration to Neon with existing `DATABASE_URL` (no value printed).
- [ ] Set plain Vercel env `DEMO_MODE=1` for Production; push and `vercel --prod --yes`.
- [ ] Smoke test: public routes, `/api/auth/providers` contains `demo`, `/api/auth/mobile/code` returns a demo code for seeded staff, sign-in page shows demo buttons, Rx upload stores via `db:` reference.
- [ ] Final full gate: tokens, tsc, lint, tests, build.

## Out of scope
EAS build, real payments, real email delivery, push notification sending, DB reset endpoint, data deletion.
