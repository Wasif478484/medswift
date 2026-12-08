# MedSwift Real Working Version — Full Feature Inventory & Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans`. Steps use checkbox (`- [ ]`) syntax. **Do not implement until the human approves this plan.**

**Goal:** turn the current real-but-partial MedSwift app + public demo mode into a trustworthy, production-ready multi-pharmacy medicine commerce platform where every advertised feature actually works.

**Architecture:** preserve the working modular monolith: Next.js 16 + TypeScript + Drizzle + Neon Postgres + Auth.js v5 + private Vercel Blob + existing MedSwift design tokens + Expo Router mobile. Add capability in dependency-aware slices; no rewrite, no fake data, no demo identities. **Lead owns** schema/migrations, shared contracts/auth/payment interfaces, deployment; disjoint specialists own independent modules; final independent review.

**Tech Stack:** Next.js 16, React 19, TypeScript, Drizzle ORM, Postgres (PGlite tests/local; Neon production), Auth.js v5, Resend, Vercel Blob, Expo Router, React Native; new provider dependency added only after selection.

**Spec:** user mission brief for real working version + earlier `docs/superpowers/specs/2026-12-03-production-hardening.md` + `docs/superpowers/specs/2026-12-07-medswift-demo-mode-design.md` + current code at `main` `26b4f1c`. Demo mode is temporary and **must be removed for the real version**.

## Global Constraints

- Preserve existing technology stack, routes, components, APIs, schemas/data, styles, custom SVG icons, `src/icons.tsx`, `public/icons.svg`, three-layer CSS tokens `primitives.css` → `semantic.css` → `components.css`, `npm run validate:tokens`, TypeScript, `oxlint`, existing tests.
- No rewriting working code merely to impose architecture; prefer modular monolith; no microservices.
- No invented medicine stock, pharmacy verification, delivery times, ratings, reviews, statistics, prescription details, payment success, OTP proof, earnings or regulatory compliance.
- Never automatically substitute prescription medicines. Pharmacy rejection re-routing currently finds **the same medicine** at another pharmacy; any substitute requires explicit customer + prescription-authority workflow, not silent re-routing.
- Never expose prescription documents publicly; private storage + access checks on every read + audit + no secrets in source/logs.
- Server-side validation + authorization + transactions; frontend checks are not sufficient. Protect every API, Server Action, admin action, storage URL and ownership check.
- No card details stored. No real payment claimed without verified server webhook + provider dashboard proof. No fake provider.
- Safe reversible migrations; backup + staging restore test; no production migration or push/deploy without explicit authorization.
- Frontend calm clinical style, `tabular-nums`, responsive, keyboard accessible, real loading/empty/error/success states; no neon/purple-blue gradients, floating blobs, heavy `backdrop-blur`, hype words, placeholder copy, or fake metrics.
- Existing user data must not be destroyed; my test data cleanup must never touch pre-existing rows.
- External services stay optional **only** where safe fallbacks are explicitly documented; in real mode, silently disabling required sign-in/Rx/payment paths is not "working".

## Approaches considered

1. **Credential-gated real COD version first** — remove `DEMO_MODE`, require real customer + verified staff identity + Resend + private Blob, keep COD + existing real order/Rx flows, then add production gaps in slices. Recommended first launch if no payment provider is chosen.
2. **Full payments + commerce production** — add payment provider, refunds/cancellation, reservation expiry, delivery dispatch/proof, notifications, complete catalogue + PHI hardening + operations + mobile production. Highest completeness; requires provider and clinical/compliance decisions.
3. **Public demo hardening only** — make the current demo prettier/tested but not a real version. Rejected; current state already demonstrates, user asked real working.

**Suggested slicing:** execute Slice 0 + Slice 1 immediately (Option 1); then choose Option 2 slices by business priority. If the user wants "everything" in one phase, Option 2 is a project, not a single patch; split subsystems.

---

## Review Focus (must test explicitly)

1. Concurrent last-unit purchases: two checkouts cannot oversell; conditional stock update + insufficient-stock rollback.
2. Concurrent order reject/re-route: cannot restock or reserve twice; only legal transitions succeed; no lost order.
3. Concurrent Rx→order conversion: one order link per prescription; cannot link another customer's order or order at another pharmacy for pharmacy role.
4. Same checkout `Idempotency-Key`: sequential + concurrent replays create one order + one stock decrement; key scope prevents cross-user replay; replay after instance restart returns original order.
5. Client tampering: forged prices, `customerEmail`, `assignedPharmacyId`, `orderId`, `status`, `qty`, `payment`, `pharmacyId`, role fields must not gain authority or corrupt totals.
6. Prescription privacy + safety: spoofed MIME/extension rejected, magic-byte mismatch rejected, malware scan verdict enforced, size cap, no public `/uploads`, non-owner + non-assigned pharmacy + rider denied, signed URLs short-lived, access audited.
7. Rejected/blocked payments + webhooks: no stock loss double-release, no duplicate order, no stock double-decrement, bad signature rejected, duplicate event id no-op, failed/expired payment releases reservation, COD not shown as paid.
8. Dispatch + delivery failure: rider can only take assigned jobs; pickup/drop OTP and proof required; COD settlement reconciled; cancellation/failed delivery restores stock correctly or preserves auditable disposition.
9. Cross-tenant attacks: customer cannot read another customer's order/Rx; pharmacy cannot read/mutate another pharmacy's order/inventory/Rx; rider cannot read another rider's job; admin checks are server-enforced.
10. Notifications + retention: duplicate webhooks/jobs don't duplicate messages; retries; retention/deletion request does not break legally required audit/payment/prescription retention; no PII/PHI in logs.

---

# PART A — CURRENT STATE (evidence from code)

## Existing working prototype (preserve; don't recreate)

### Customer
- Home + live offers + hero + categories + quick search; area ids `gulshan`, `dha`, `clifton` (`app/page.tsx`, `src/screens/Home.tsx`, `app/providers.tsx`).
- `/browse`: live medicine search, category/pharmacy filters, local sort/filters, stock badges, price; `/api/offers`; `/api/medicines/suggest` backend. Add autocomplete + detail pages.
- `/cart`: persistent localStorage basket; one pharmacy; add/update/remove/clear; qty clamp to observed `maxQty`; area; summary.
- `/checkout`: stable idempotency key; single pharmacy; live revalidation; COD only; order attribution from caller; `/track` + `trackToken`.
- `/track`: `?id` + `?token`, localStorage fallback, 3s polling, real status, error/empty states.
- `/rx`: private upload; JPG/PNG/WebP/PDF; 10 MB; magic-byte sniffing; no automatic dispense; pharmacy review state + notes + alternatives on `/account`; approved Rx conversion from live stock into one-pharmacy cart; order linkage `prescriptions.order_id`.
- `/account`: order list + own prescription list + conversion. **No customer profile, address, saved pharmacy, notifications, order cancellation, returns, refills.**
- `/how`, `/partners`, `/sign-in`, `/track`; shared `SiteHeader`, `Footer`, `Modal`, `Stepper`, `RouteMap`, `Icon`, `Toast`, `Skeleton`, `EmptyState`; dark/light theme.
- **Customer auth currently:** any verified email can be a customer; staff emails get staff role. No mobile customer verification; mobile customers are guests.

### Pharmacy
- `/pharmacy`: order queue accept/reject/ready/complete with legal transitions; reject auto re-routes same medicine to another verified+open in-stock pharmacy if possible, else unfulfilled; re-route audit flag; restore/reserve stock transactionally.
- Shelf inventory per medicine: qty + price; low-stock `<10`; expiry text shown; store open/close; order history. No medicine creation; no stock movements/batches; no prescription assignment in pharmacy UI (admin assigns); no pharmacy profile/license editing; no revenue/payouts.
- Rx queue scoped `assignedPharmacyId`; pharmacist notes + alternatives + reviewer + timestamps + rejection reason; approve/reject; private doc viewer; Rx order linkage.
- **No explicit `pending → pharmacy accepted prescription → dispensing` distinct from `order prescription review`; no verification that Rx medicine/qty/dosage/patient/issuer match order.**

### Rider
- `/rider`: shared ready-job pool + jobs assigned to caller; accept + mark delivered; local online/offline only; order state `3→4→5`; assigned `riderId`; no pickup proof, delivery OTP, address/navigation, COD collection/reconciliation, earnings/payouts, failed delivery/cancellation, rider profile.

### Admin
- `/admin`: active/delivered/re-routed/pending Rx/unassigned Rx/open verifications/open flags/staff/pharmacy metrics (all DB-derived); verification approve/request-changes; preserve verification rows; flag resolution; staff add/remove/role; primary admin guard; Rx assignment to pharmacy; audit log writes.
- **No real pharmacy provisioning + `pharmacies.verified` linkage, licence renewal, pharmacy staff hierarchy, medicine catalogue admin, order monitoring drill-down, dispatch/rider assignment, payment/refund oversight, prescription workflow deep view, complaints, retention, config.**

### Order lifecycle
Current six states: `0 Order placed`, `1 Pharmacy matched`, `2 Pharmacy accepted`, `3 Ready for pickup`, `4 Out for delivery`, `5 Delivered`. No rejected/cancelled/failed/payment-pending/prepaid states; no reservation expiry; no rider/pharmacy timestamps; no server event outbox.
Payment method type `'cod' | 'card' | 'wallet'`, but API accepts only `cod`; card/wallet must remain hidden until real integration. **No payment status.**
Delivery fee `49`, free over `1500`, six-state progression, re-routing. **No delivery address or delivery-zone check** (area only); no ETA based on real data.

### Platform
Drizzle tables currently: medicines; pharmacies; stock_entries; Auth.js user/account/session/verificationToken; verifications; prescriptions + private `prescription_documents`; orders + order_lines; staff; customers; flags; audit_log. See `src/db/schema.ts`.
`audit_log` exists; not every required event is written; no retention policy; no rate-limit durable store; no payment/payout tables; no batches/movements; no notifications; no rider payouts; no addresses; no order cancellation/failed states.
No global CSRF middleware, CSP/hardening baseline, rate limiter, malware scanning, data export/deletion, monitoring/alerting, backups/DR verification in repo.
Migrations generated + applied locally/production through Drizzle; `npm run db:migrate`; `npm run db:seed`; production seed requires `ALLOW_PROD_SEED=1` per project convention; no production reset.

### Mobile (`D:\OOAD project\apps\mobile`)
Expo 54 + expo-router + TypeScript; secure token storage; real backend API; light/dark tokens; >=44pt buttons mostly; custom SVG `Icon` + react-native-svg.
Customer screens: home area selection + GPS nearest area + live stock; browse + suggestions API dependency; basket; COD checkout + idempotency; track + token; image camera/gallery Rx (not PDF); no customer auth/profile/address; no push customer.
Pharmacy/rider/admin screens use Bearer staff OTP; limited parity (pharmacy stock/order/Rx, rider accept/delivery, admin verification + flags + metrics + staff varying coverage); no EAS build run.
**Mobile OTP currently returns code in demo mode only; real mode requires Resend + email.** API base configurable; no offline sync; no app tests; no production push registration until EAS project + `EXPO_PUBLIC_EAS_PROJECT_ID` + credentials.

### Real/demo boundary to remove
`DEMO_MODE` currently `1` on Vercel and `src/demo.ts`; demo Credentials provider `demo`; seeded demo roles; demo OTP return; private Postgres `prescription_documents` fallback; demo banner. **Real version:** `DEMO_MODE=0`/remove; no public demo staff; use real customer + verified staff + Resend + Blob; use separate `staging`/`demo` database for any future demo; production data kept. Remove test/demo artifacts only if known to be mine; never wipe shared data.
Production currently has 1 pre-existing customer + audit rows; no order/Rx at last check; verify current counts in staging.

---

# PART B — REQUIRED FEATURES (COMPLETE BACKLOG)

Priority: **P0** security/data correctness; **P1** core real-world commerce; **P2** operations completeness; **P3** scale/polish. `Existing` means present but often incomplete; `Partial` means not production complete; `Missing` means not implemented; `Blocked` means external decision/credential.

## 1. Customers

| Feature | State | Required work | Priority |
|---|---|---|---|
| Registration / verified customer | Existing (web magic link; email not returned by order APIs) | Production email; customer profile; duplicate/alias handling; lowercase/trim; mobile customer verified login or clearly separate guest. | P0/P1 |
| Password / phone verification where supported | Missing | Only add if business needs; choose phone provider; don't weaken verified email. | P3 |
| Account recovery + session management | Partial (magic link; revoke removal for staff checked; no customer session list) | Recovery flow; session revocation; logout all; expiry; device/session list; secure cookies; no password if none. | P0/P1 |
| Customer profile | Missing | Name, phone, address(es), preferred pharmacy/area, emergency-free minimal PII; customer can read/edit/delete own; data isolation. | P1 |
| Delivery address | Missing | Saved + one-off addresses; recipient name/phone; address validation; delivery-zone match; no assumption `area=gulshan`; checkout requires address. | P0/P1 |
| Cart | Existing (localStorage; one pharmacy; real stock; qty cap; Rx link) | Revalidate on server; recover on device; handle price/stock change; expired Rx; pharmacy unavailable; no silent substitution; clear messaging. | P0/P1 |
| Checkout | Partial (COD + idempotency + Rx; no address/payment other than COD) | Server order recalc; price/stock snapshot; reservation; payment choice; confirmation; duplicate submit; failure/retry; cancellation; order receipt; email/SMS optional. | P0/P1 |
| Order tracking | Existing (real status + token; polling; no websockets) | Authenticated ownership + token; real pharmacy/rider names; timestamps; ETA only when real; real event history; notifications; re-routing + failure + cancellation + refund display. | P1 |
| Order history | Existing (own list) | Pagination/filter/search; receipts; reorder safe revalidation; cancellation/return where legal; linked Rx; no PII leakage. | P1 |
| Search / compare | Existing (live in-stock search; filters/sort; suggestions backend; no detail page; `pharmacy` server filter ignored) | Brand + generic + active ingredient + strength + form + pack + category + prescription class; typo tolerance; autocomplete UI; pagination server-side; pharmacy + price + stock + ETA + distance + verified; medicine detail; price history only from real data; saved searches. | P1 |
| Reviews / ratings | Existing only seeded/static pharmacy ratings + reviews; no customer reviews | Real verified-purchase reviews + moderation + reporting + aggregation; never invent ratings. | P3 |
| Notifications | Partial (push token registration; polling; no send; customer not supported) | Order state, re-route, prescription result, payment/refund, promotional opt-in separate; email + in-app + push; real-time or reliable queue; delivery receipts; preferences; retries; no sensitive Rx content in notifications. | P1 |
| Approved-Rx conversion | Existing (approved + unlinked + own; pick in-stock medicine + pharmacy + qty) | Customer + pharmacy + prescriber verification; verify prescribed medicine/strength/form/qty/refills/expiry; no auto-substitution; prescription status lock; order Rx fulfilment; link order. | P0/P1 |
| Payments + COD | Partial (COD only; real checkout; no card/wallet; `PaymentMethod` overstates) | Real provider; COD where licensed; deposit/advance if needed; order payment state; receipts; failed/expired/refunded; COD reconciliation; fee rules; refunds. | P0 (provider-dependent) |

## 2. Medicine catalogue + inventory

| Feature | State | Required work | Priority |
|---|---|---|---|
| Medicine master | Partial (`id,name,brand,salt,strength,form,pack,category,rx,tone`; no manufacturer/registration) | Separate `Medicine`, `MedicineVariant`, `Pharmacy`, `Inventory`, `InventoryMovement`, `InventoryBatch`; brand + generic + active ingredients + strength + dosage form + pack size + manufacturer + registration + scheduling + verified data + storage. No per-pharmacy duplication. | P1 |
| Variants | Missing | Strength/form/pack/size; SKU; barcode; aliases; substitutes only explicitly curated + customer-approved; never auto-substitute Rx. | P1 |
| Pharmacy-specific inventory | Partial (`stock_entries.pharmacy_id + medicine_id,qty,price`; one unit per medicine) | Independent stock + prices per pharmacy; location; reorder level; cost? (access restricted); expiry; batch; reserved vs available; selling price; MRP/tax; currency; price history; restock. | P0/P1 |
| Stock accuracy | Partial (conditional checkout reservation; reject re-route; no expiry filtering; `expiry` text; no reserved field) | Atomic `available = on_hand - reserved`; no oversell; order reservation + expiry + release + commit + cancellation; batch FEFO/FIFO; expired stock excluded; stock take; negative checks; concurrency tests. | P0 |
| Low-stock alerts | Partial (UI `<10`; no notifications; real field) | Real per-pharmacy threshold; alert; email/push; snooze; history; restock suggestion. | P1 |
| Expiry tracking | Partial (text only; no checks) | Real `expiry_date`; quarantine expired; near-expiry alerts; batch returns/disposal; FEFO; prevent sale expired; immutable movements. | P0/P1 |
| Movement history | Missing | Auditable `InventoryMovement`: receive, reserve, commit, release, return, adjust, transfer, expired, damaged; actor/reason/time/before/after; order/Rx references. | P1 |
| Batch management | Missing | Batch no. + supplier + received + expiry + qty + cost + location; per-batch reserve/dispense; recalls; serialization where regulated. | P1 |
| Inventory imports | Missing | CSV/XLSX safe import; validation; dry run; duplicate detection; column mapping; error report; bulk update; no accidental overwrite; audit; Postgres transaction. | P1 |
| Stock synchronization | Missing | Pharmacy POS/external inventory sync only if real provider; conflict policy; reconciliation; sync logs; don't invent. | P3 (provider) |

## 3. Pharmacies + pharmacist verification

| Feature | State | Required work | Priority |
|---|---|---|---|
| Multi-pharmacy | Existing (multiple pharmacies; one stock + order each) | Onboarding; separate tenants; branch locations; hours; services; pharmacy name/licence; area + geo distances; distance radius; accepted payments; COD; verified + open; suspension. | P1 |
| Verification | Partial (`verifications` apps + admin approve/request changes; approval doesn't create/verify pharmacy; seeded verified pharmacies) | Admin workflow from application → documents → review → approve → create `pharmacies.verified=true`; licence number + issuing authority + expiry; owner details; inspection; rejection reason; renewal reminders; suspension; audit. No claim of legal compliance without professionals. | P0/P1 |
| Staff roles | Partial (`customer,pharmacy,rider,admin`; staff `pharmacyId,riderId`; live recheck) | Split pharmacy owner + pharmacy staff + licensed pharmacist; per-store scoping; invitations; remove/revoke; role history; least privilege; multi-store? (only if needed). | P1 |
| Pharmacist credentials | Partial (`reviewed_by`; no verification of reviewer licence in DB) | Verified pharmacist registry; credential id + issuing authority + expiry; admin review; scope; record reviewer identity snapshot; only licensed pharmacist can dispense/approve according to law. | P0/P1 |
| Pharmacy profile | Partial (name,monogram,area,address,hours,verified; no pharmacy edit) | Edit pharmacy; logo; phone; email; website; licence; pickup/delivery instructions; opening exceptions; payout; store status reason; verification status. | P1 |
| Pharmacy matching | Partial (customer picks; reject picks first verified+open+stock; no distance/area/price) | Real address + distance; delivery-zone eligibility; opening hours; availability; patient prescription constraints; price; rating only real; pharmacy acceptance; fair matching rules; no pressure/order stealing; reassignment; controlled re-route. | P1 |
| Pharmacy acceptance/rejection | Existing (accept/reject; reason on Rx not order; re-route same medicine; no cancellation if no candidate leaves unfulfilled) | Order rejection reason + category; inventory shortage; wrong prescription; cannot fulfil; alternative offers require customer approval; no-stock handling; notify customer + re-route + admin; preserve audit. | P1 |
| Single pharmacy fulfilment | Existing (all order lines one pharmacy; re-route entire order; no split orders) | Confirm no silent splitting; choose split only if customer agrees; keep one-pharmacy guarantee; re-route whole order only if all lines available; track source pharmacy changes. | P1 |

## 4. Secure prescription upload + pharmacist verification

| Feature | State | Required work | Priority |
|---|---|---|---|
| Secure upload | Existing (auth-optional upload; private Blob/local/demo DB; JPG/PNG/WebP/PDF; 10 MB; safe name; byte sniffing; no public; audit) | Require appropriate caller in real mode; optional pharmacy pre-screen; extension + MIME + magic-byte + size + dimensions + PDF safety; virus/malware scan; quarantine until scan clean; strip metadata; encryption at rest/in transit; private object storage; no unauthenticated access. | P0 |
| Rx record | Partial (`status,notes,alternatives,orderId,customerEmail,assignedPharmacyId,reviewedBy,reviewedAt,rejectionReason`; no patient/prescriber/dosage/quantity/Rx date/expiry) | Patient name + verified customer match; medicine(s); strength/form; dosage; quantity + refills; prescription date + expiry; prescriber name + credentials + contact + clinic; issue + receipt dates; diagnosis only if legally required; controlled-drug rules; image/PDF pages. | P0/P1 |
| Review queue | Existing (assigned pending queue + reviewer + notes + alternatives + rejection) | Assignment; claim; priority; due date; unclaimed; changes-requested + customer re-upload; history; reviewer credential check; second verification for controlled meds; no auto-approve; view source document + order. | P1 |
| Approval / rejection | Existing (approved/rejected pending; reason; reviewer + time; atomic; order linkage) | Partial approval; medicine-level verification; corrected instructions not silently edit original; reason; request re-upload; customer confirmation; pharmacist override record; prescription-authority verification; expiry block; audit. | P0/P1 |
| Document access | Existing (owner + assigned pharmacy + admin; attachment + nosniff + no-store; token auth; `db:`/`local:`/Blob `get`) | Require live checks on every request; short-lived signed URL if ever used; separate origin; access logging; IP/user + timestamp + purpose; deny rider; admin scope; download retention; no prescription content in logs. | P0 |
| Order↔prescription linkage | Existing (`prescription.order_id`, one-to-one atomic; own order; pharmacy scope; optional approve `orderId` validated) | Fulfilled order lines → dispensed quantity; prescription order ID + pharmacy order ID; original pharmacy assignment sync if re-routed; already-dispensed cannot re-link; refills; audit. | P1 |
| Retention / deletion | Missing | Legal retention periods; customer deletion request separate from mandatory medical retention; anonymization; purge process; backups; access restrictions; document encryption keys; retention schedule + policy approved locally. | P0/P1 |
| Audit history | Partial (`audit_log`, event writes; inspect completeness) | Complete authentication, prescription create/read/access/decision/reassign/link/dispense, inventory, verification, order, payment, admin events; immutable; query UI; redaction; retention; no secrets/PHI over-logging. | P0/P1 |

## 5. Order + checkout + fulfilment engine

| Feature | State | Required work | Priority |
|---|---|---|---|
| Order model | Existing (integer id; `MS-n`; one pharmacy; area; payment `cod`; status; total; `customerEmail`; `trackToken`; `riderId`; `rerouted`; createdAt; lines snapshot) | `customer_id`, address + address snapshot; recipient phone/name; pharmacy assignment history; `prescription_id`s; payment status + method + provider refs; reservation expiry; accepted/prepared/pickedUp/delivered/failed/cancelled timestamps; delivery notes; order number unique; `updated_at`; `cancelled_by`; `cancel_reason`; delivery fee + tax + discounts + totals + currency. | P0/P1 |
| State machine | Partial (six states; legal checks; conditional update; no cancel/failure/payment states; other endpoint removed) | Explicit expanded states suggested in brief OR keep six-state model + separate payment + fulfilment state. Required states: `PLACED,MATCHING,PHARMACY_ACCEPTED,PRESCRIPTION_REVIEW,PREPARING,RIDER_ASSIGNED,PICKED_UP,OUT_FOR_DELIVERY,DELIVERED,REJECTED,CANCELLED,FAILED,REFUND*`. Enforce server transitions + actor + ownership + timestamps + audit. No arbitrary increments. | P0/P1 |
| Transactional reservation | Existing (conditional atomic stock decrement; no reservation window; stock check + update; create order; reject re-route; rollback) | Reservation records; `qty_on_hand`, `qty_reserved`; reserve→commit→release; expiry job; concurrency; no double-reserve; duplicate checkout; pharmacy stock sync; release on cancellation/rejection/expiry; pickup commit; no oversell. | P0 |
| Duplicate protection | Partial (process-local 5m `Idempotency-Key`, scoped caller + body + guest cookie, concurrency; replay returns original; no durable checkout after restart) | DB `idempotency_keys` keyed `(caller_scope,key)`, request body hash, result order id, status, expires; insert-first unique; replay same key + body returns original; same key + different body `409`; retention; route test restart + multi-instance. Web `Idempotency-Key` stable; mobile stable per checkout; server never derive key per attempt. | P0 |
| Validation | Partial (validated `pharmacyId`, `area`, `payment=cod`, `lines`, integer positive qty, medicineId; server price; max 50; no client price; no address; no `Rx` server check; no area validation against delivery zone) | Boundary schema; price/qty/pack checks; `medicine.rx` requires approved prescription; Rx verification; pharmacy + stock + hours + zone + payment + address; order total recalc server; safe error codes not raw DB errors; request size + rate limit. | P0 |
| Pharmacy matching + re-route | Partial (same-medicine re-route; verified+open+stock; no scope; no area; no notification; no address; no cancel) | Check delivery zones; hours; verified; same medicine + strength + form + qty + pack; prescription permissions; price changes; customer approval; re-route policy; reassign prescription; cancel if no eligible; no automatic substitute; atomic restock + reserve; audit + notify. | P1 |
| Cart/checkout UX | Existing (real + accessible improvements; no address; no pharmacy comparison in cart; no price-change diff; no empty-order hints polish) | Address + phone; review changes; contact; prescription warning; delivery fee + total; payment; order summary; confirmation; error recovery; keep stock/price live; no fake payment. | P1 |
| COD workflows | Partial (COD order; no payment flag; no rider cash record; no reconciliation) | `payment_status=pending_cod→collected→settled`; cash due + tendered + change; rider cash ledger; pharmacy payout net COD + commissions if any; failed delivery handling; admin reconciliation; COD limits; receipt. | P1 |
| Payments | Missing | **Provider selection required** (evaluate Stripe/PayFast/JazzCash/EasyPaisa/Raast/1LINK/bank/local gateway; verify provider + market + currency + pharmacy model; no invented availability). Server-side checkout session; `payment_status`; provider customer?; webhook; verify signature; event id + event type + timestamp + replay protection; server receipt; amount + currency match; no card data; duplicate webhook; failed/expired/cancelled; out-of-order events; reconciliation; no payment pretend. | P0 (real payment) |
| Refunds/cancellation | Missing | Legal cancellation window; customer + pharmacy + admin permissions; reason; before/after pickup; stock disposition; payment refund API + webhook; partial refunds; restocked vs disposed; COD return; refund status; customer notification; audit. | P1 |
| Delivery | Partial (rider accept + mark delivered; rider assigned; no pickup/drop/OTP/address; no maps; no ETA; no failed state) | Real address + zone; delivery fee + distance; dispatch assignment by admin/pharmacy + rider capacity; accept/reject reassignment; pickup confirmation; OTP proof; recipient name/photo/signature if needed; drop location; failed delivery + reason + retry; pickup scheduling; route optimization only if real data; delivery logs. | P1 |
| Rider assignment | Partial (first-come accept shared ready pool + assigned lock; no admin dispatch; no rider eligibility; no reassignment; no workload) | Rider verification + vehicle + availability + area + capacity; admin dispatch; order→rider; unassigned; reassignment with audit; rider scope; no other rider read; accept/reject; pickup + drop proof; timestamps; notification. | P1 |
| Notifications | Missing (polling only + push boundary) | Real-time tracking + push + email + SMS optional; per-order events; order receipt; pharmacy + rider + customer; prescription decision; re-route; payment; dispatch + pickup + delivery + failed; retry + DLQ + no duplicates + template rendering + secrets + privacy. | P1 |
| Operations analytics | Partial (real DB metrics; no time series/revenue because no revenue data; active/delivered/re-routed/Rx/pharmacy/staff/flags counts) | Real sales + revenue + GMV + order volume + AOV + conversion + repeat; pharmacy performance; rider performance; inventory value + shrinkage + expiry; prescription throughput + rejection reasons; delivery time + failure + ETA accuracy; payment reconciliation; search no-results; funnels; charts; date filters; no hardcoded data. | P2 |

## 6. Admin

- [ ] Customer management; staff invitations + roles + scope; pharmacy licence + verification + suspension + documents + renewal; pharmacist credentials; rider verification + documents + availability + vehicle + payout.
- [ ] Pharmacy verification + provisioning + store management + tenant data; medicine catalogue; variants; manufacturers; categories; regulated classifications; price/stock oversight; inventory movements; order monitoring + reassignment + cancellation + re-route; prescription workflow + reviewer + assignment + audit.
- [ ] Payment + refund oversight + payout + COD settlement; order disputes + complaints + reporting + support notes.
- [ ] Real operational analytics + saved reports + exports; platform configuration; feature flags; announcements; campaigns only with consent; system health + audit logs + webhooks + sync status.
- [ ] Bulk actions safe + permission-checked + audited; no silent destructive changes; `approveVerification` no data loss; `admin@medswift.local` not a permanent real hardcoded admin if securely provisioned alternative exists.

## 7. Security + auth

- [ ] Real customer + staff verified identity; staff allowlist + invitations; pharmacy + pharmacist + rider scope; password/session/MFA per risk; account recovery; session revocation + revocation checks + token version; lower-case normalization; login + failed login rate limits + lockout; no hardcoded production admin; no public `DEMO_MODE`.
- [ ] RBAC server-enforced for pages, APIs, Server Actions, document reads, storage, webhooks; IDOR + cross-tenant tests; `customer`, `pharmacy`, `pharmacist`, `pharmacy_owner`, `pharmacy_staff`, `rider`, `admin` if role split; currently only `customer|pharmacy|rider|admin`.
- [ ] Production secrets in managed env; `AUTH_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN`, `AUTH_URL`, `AUTH_TRUST_HOST`, `ALLOW_PROD_SEED`, payment + EAS + push env; rotate secrets; no secrets in source/logs/commits; `.env` names only.
- [ ] CSRF checks for custom cookie-authed mutations; `Origin` + `Sec-Fetch-Site`; CSP; HSTS; XFO; Referrer-Policy; Permissions-Policy; secure `__Host-` cookies; same-site; trusted proxies; no wildcard CORS.
- [ ] Rate limiting for auth, OTP, uploads, checkout, search, admin + payment; abuse prevention; idempotency; payload size; malicious file scanning; XSS/SQLi + CSRF tests; injection safety; secure headers.
- [ ] Observability + audit; request IDs; error tracking; no PII/PHI in logs; backups + restore; incident response; retention + deletion; data minimization; privacy notice; encryption; key rotation; no real legal compliance claims without qualified review.

## 8. Mobile production

- [ ] Customer verified login OR retain explicit guest checkout but private Rx requires verified customer; customer profile + address + order history + notifications; tracking + receipts + cancellation + Rx.
- [ ] Customer + staff sessions secure; OTP magic-link/code verified; no returned demo code; staff role refresh + revocation; API URL per build profile; production API URL; no accidental prod pointing from dev.
- [ ] Pharmacy staff + pharmacist + rider + admin parity as appropriate; prescription image + PDF; notes + alternatives + rejection + assigned-only + reviewer; inventory + batches + expiry + restock + order progression + reassignment + Rx review.
- [ ] Camera + gallery permissions; permission recovery; image/PDF validation; secure upload + progress + retry; no fake `sent`/`delivered`; offline draft + retry but no double order; idempotency stable per attempt + server durable key; persistent cart.
- [ ] Push registration (`POST /api/push/register`; EAS project id; iOS + Android; secure `expo-notifications`; customer + staff; order events; permissions; revocation; notification payload no PHI; EAS + live-device verification; `EXPO_PUBLIC_EAS_PROJECT_ID`, `EXPO_TOKEN` only in CI, no source secrets).
- [ ] Real EAS build + iOS + Android + update + store release; EAS profile + version + channel + credentials; no claiming build success without output.
- [ ] Responsive mobile UI + screen-reader labels + focus + touch targets + contrast + empty/error/loading + i18n; actual device + screen reader + OS + slow network + keyboard test.
- [ ] Mobile test suite + typecheck + lint + e2e + API contract tests + `PaymentMethod` alignment (web currently `'cod'` only in real API, `'card'|'wallet'` must not remain selectable unless real).

---

# PART C — ENGINEERING BREAKDOWN + FILE OWNERSHIP

**Lead / orchestrator (Agent 0):** shared schema + generated migrations; contracts; auth; payment interfaces; env; deployment; cross-module integration; conflict resolution; tests; final review. No other agent edits shared files.

**Agent 1 Customer frontend:** `app/page.tsx`, `app/HomeClient.tsx`, `app/browse/**`, `app/cart/**`, `app/checkout/**`, `app/track/**`, `app/rx/**`, `app/account/**`, `app/providers.tsx`, `app/sign-in/**`, `src/screens/Search.tsx`, customer components, not `src/db/**` or `app/api/**`.

**Agent 2 Catalogue + inventory:** `src/db/queries.ts`, `app/api/offers/**`, `app/api/medicines/**`, inventory-specific DB modules once created, `app/api/prescriptions` no; inventory UI handoff to Agent 5. Request shared schema from lead. Atomic inventory core in `src/db/orders.ts` is lead-owned unless transferred cleanly.

**Agent 3 Security + prescription:** `src/auth*.ts`, `app/api/auth/**`, `app/api/prescriptions/**`, `src/db/prescriptions.ts`, `src/db/audit.ts`, private document routes; hardening shared guards handed to lead. No exposing secrets.

**Agent 4 Orders + checkout + payments + delivery:** `app/api/orders/**`, `app/api/rider/**`, order/delivery components after contracts; shared `src/db/orders.ts` changes lead-owned; payment webhook + payment DB lead + specialist shared integration. No inventing provider.

**Agent 5 Pharmacy + pharmacist + rider + admin:** `app/pharmacy/**`, `app/rider/**`, `app/admin/**`, `app/api/pharmacy/**`, `app/api/admin/**`, `src/db/admin.ts`, `src/db/metrics.ts`, operations components. Conflicts with Agent 3 on prescriptions/auth go to lead.

**Agent 6 QA + security + independent review:** read-only baseline + final review; run tests; verify real user journeys; security + perf + diff + test honesty; no implementation in review phase unless lead opens fix task.

**Mobile:** after web contracts are stable, disjoint `apps/mobile/**` specialist; no parallel edits with web schema unless lead coordinates; separate repo + commits + verification.

---

# PART D — EXECUTION PHASES (CHECKBOXED)

## Slice 0 — Real-version safety + scope + environment

- [ ] Confirm which slice is being built: Option 1 credential-gated real COD version or Option 2 full payments + commerce.
- [ ] Confirm real operating market, currency (currently PKR `formatPKR`; verify `Rs` + grouping), legal restrictions, prescription regulation, payment provider, COD permission, pharmacy contracts, delivery operations, data retention + regulatory reviewers.
- [ ] Create clean `staging` + disposable test PGlite/Postgres + test Vercel Blob + test Resend; back up production; confirm existing user data; don't migrate shared prod until staging restored.
- [ ] Snapshot + recon current `DEMO_MODE`, staff, customers, order/Rx counts, env names (never values); inventory of hardcoded/demo copy + test artifacts.
- [ ] Confirm `DEMO_MODE=0`/remove on production; remove `demoProvider`, public `DEMO_EMAILS`, demo OTP return, demo banner; remove test credentials; public production demo moved to separate project/db if needed.
- [ ] Require `RESEND_API_KEY`, verified `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN`, `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST`, `ALLOW_PROD_SEED` only for seeding; verify production has private Blob + email + DB + TLS + secrets.
- [ ] Test real customer magic link + verified staff + pharmacy + rider + admin sign-in; revocation + logout + recovery.
- [ ] Baseline tests + build + lint + token + mobile checks on current commit; classify pre-existing vs introduced.

## Slice 1 — Minimal truly working real COD version (recommended first launch)

**Core journey:** verified customer registration → address + live stock search → choose pharmacy + in-stock medicine → safe cart → COD checkout + address + idempotency → pharmacy verified + accepted + prepared → rider assigned + pickup + delivery + proof → tracking + receipt + customer/staff notifications. **Rx journey:** private secure upload → admin assign verified pharmacy → licensed pharmacist verify prescribed medicine + strength + form + quantity + expiry + prescriber as applicable → approve/reject + reason → customer chooses in-stock prescribed medicine at approved pharmacy only → order linkage + dispensing record. **Admin** verify pharmacy + pharmacist + rider, manage stock + orders + Rx + audit. 

- [ ] Remove demo; production migration; production seed only into empty/staging DB; real pharmacy onboarding + verified pharmacist + rider staff setup without hardcoded secrets.
- [ ] Customer address + recipient + phone; checkout requires valid address + delivery zone + pharmacy match; no hardcoded `area=gulshan`.
- [ ] Real prescription requirement server-side for `medicines.rx`; approved-Rx match + no substitution + prescription quantity; no ordering Rx medicines without verified approval.
- [ ] Persist reservation + expiry + release + commit + cancellation + failed-delivery stock disposition; no oversell; durable idempotency (Slice 1 minimum DB `idempotency_keys`).
- [ ] Order cancellation + failed delivery + rejection reason + customer notification; reassignment + re-route with customer approval if pharmacy match changes; no silent substitutions.
- [ ] Real event notifications (in-app + email; push optional); order + prescription + pharmacy + rider messages.
- [ ] Real rider workflow + pickup + OTP proof + COD collection + settlement; admin/rider dispatch + reassignment.
- [ ] Admin real pharmacy verification + staff + medicine + order + Rx + COD reports; audit query.
- [ ] Customer real profile + order + Rx + notifications; customer data privacy + delete/export request handling.
- [ ] Full automated tests + staging live journeys + security + backups + monitoring + production launch checklist; only then deploy if separately authorized.

## Slice 2 — Catalogue + inventory completeness

- [ ] Medicine + variant + manufacturer + registration + pack + strength + form + active ingredient + generic + category + scheduling + verified sources.
- [ ] Batch + expiry + restock + adjustments + movements + audit + FEFO + expired blocking + near-expiry + low stock + inventory import + reconciliation + per-pharmacy price + reorder.
- [ ] Search + suggestions + typo tolerance + pagination + detail + real pharmacy comparison + price + stock + verified + ETA + distance + category + scheduling + filters + sorting; don't show unavailable stock.
- [ ] Real pharmacy stock editing + reservations + pickup; no arbitrary inventory overwrites.

## Slice 3 — Payments + cancellation + refunds + reconciliation

- [ ] Provider selected; provider sandbox + live verification; server checkout + `payment_intents` + `payment_events` + webhook + signature + replay + event id + amount/currency + order matching + payment status transitions.
- [ ] Capture + COD coexistence + fees + discounts + tax + receipts + invoices; failed + expired + cancelled + succeeded + partially/fully refunded.
- [ ] Order reservation policy + payment expiry + release + cancellation + failed payment + failed delivery + stock restore + customer notification + admin oversight.
- [ ] Refunds partial/full + provider webhook + COD return + credit note + audit; no refund claims without provider result.
- [ ] Rate limit + reconciliation + dispute + payout + earnings + payment tests + webhook replay + out-of-order + concurrent webhooks + duplicate checkout.

## Slice 4 — Real-time operations + dispatch + proof + earnings

- [ ] Real-time order tracking + event history + websocket/SSE or reliable push + accurate real ETA; no invented delivery times.
- [ ] Dispatch + rider eligibility + workload + availability + area + vehicle + scheduling + reassignment + acceptance/rejection + failure recovery.
- [ ] Pickup + delivery OTP + recipient proof + photo/signature if required + address + COD + failed delivery + route + maps only when real.
- [ ] Rider earnings + payouts + COD cash + admin settlement + rider history + proof.
- [ ] Pharmacy + rider + admin + customer notifications + templates + preferences + no PHI leakage + retry/DLQ.
- [ ] Operations dashboards + real metrics + reports + exports + complaints + audit + drill-downs.

## Slice 5 — Full admin + governance + retention + scalability

- [ ] Full staff + customer + pharmacy + pharmacist + rider management; verification renewal; suspension; permissions; audit.
- [ ] Retention + deletion + anonymization + export + consent + privacy + incident + backups + key rotation + encryption review; professional compliance review.
- [ ] Security scan + penetration test + dependency audit + CSP + rate limits + injection + XSS + CSRF + IDOR + access review + secret scan.
- [ ] Performance measurement first: DB query plans + indexes + N+1 + slow search + pagination + caching + frontend bundle + images + rendering + connection pooling + serverless + Vercel + Neon limits + queue; don't optimize blindly.
- [ ] Observability + alerts + error + audit + backup restore + DR + runbooks + release + rollback + feature flags + support + docs.
- [ ] Accessibility + responsive + i18n + content + SEO + maintainability + dead code + test coverage + contract + mobile test + EAS + live-device + store.

## Slice 6 — Mobile production

- [ ] Build on Slice 1 backend; mobile customer auth/address + order + Rx + tracking + notifications; staff parity; COD + payment matching.
- [ ] Camera + gallery + PDF + secure upload + retry + permission recovery + image/PDF checks + storage.
- [ ] Push + EAS project + iOS + Android + production + OTA policy + push permissions + token lifecycle + payload privacy.
- [ ] Secure store + profile + reset + session + offline + idempotency; no fake state; no production data in demo.
- [ ] Mobile test suite + e2e + lint + typecheck + device + accessibility + QA.

---

# PART E — REQUIRED TEST MATRIX

## Unit
- [ ] Validation + formatting + state machine + pricing + discounts + fees + totals + currency + quantity + expiry + pharmacy matching + Rx eligibility + permissions + token + retention + webhook parser + notification template + inventory adjustments.

## Integration (PGlite + test Postgres + staging)
- [ ] Concurrent stock reservations + duplicate checkout + concurrent webhook + concurrent re-route + concurrent Rx link + concurrent admin mutations + conditional updates + transaction rollback + reservation expiry + release + commit + refunds + restock + restock disposition.
- [ ] All 10 customer/pharmacy/pharmacist/rider/admin journeys; unauthenticated vs forbidden (401/403); missing/invalid role; cross-user id; cross-tenant; IDOR; token revocation + expiry; invalid upload; private file; no public file; prescription scope; order scope; stock scope; pharmacy scope; rider scope; admin scope.
- [ ] Migration up + down safety + backup + restore + migration order + empty production + existing data + duplicate rows + orphan cleanup + check constraints + indexes + FK + data preservation + no accidental production reset.
- [ ] Drizzle Neon + PGlite compatibility + transactions + production driver + concurrency + pooling + serverless + migration; not PGlite-only.

## Payment
- [ ] Signature + replay + duplicate event + wrong amount + wrong currency + order mismatch + failed + expired + cancelled + refund + dispute + out-of-order + partial + concurrent + COD; provider sandbox + reconciliation + no secret + no card data + no fake success.

## E2E / manual
- [ ] Customer registration → search → compare → cart → checkout → payment/COD → tracking; pharmacy inventory → order accept/reject/re-route → prepare → pickup; pharmacist Rx review → approve/reject → convert; rider accept → pickup → deliver + proof; admin verify + manage + monitor + audit; mobile customer + pharmacy + pharmacist + rider + admin.
- [ ] Real email + real private blob + real Neon + real Vercel + real payment sandbox + real push + live device + mobile EAS + notification.

## Quality
- [ ] `npm run validate:tokens`; `npx tsc -b`; `npm run lint`; `npm test`; `npm run build`; `npm run test:smoke`; `npm run db:migrate` on staging; `npm run db:generate` reconciliation; `npx drizzle-kit check` if supported; `npx audit` + secret scan + dependency check + performance + accessibility + axe + Playwright + k6/load only after correctness.
- [ ] Mobile `npm run typecheck`; `npm run lint`; `npm test`; EAS build; device.
- [ ] No test uses real customer data; no secrets printed; no records deleted; test cleanup only rows created by test; no fake verification; verification output saved.

---

# PART F — SHARED CONTRACTS TO FREEZE FIRST

- [ ] `Medicine`, `MedicineVariant`, `Pharmacy`, `Inventory`, `InventoryMovement`, `InventoryBatch`, `Customer`, `Address`, `Prescription`, `PrescriptionReview`, `Order`, `OrderLine`, `OrderEvent`, `OrderState`, `Payment`, `PaymentEvent`, `PaymentStatus`, `Refund`, `Rider`, `Dispatch`, `ProofOfDelivery`, `AuditLog`, `Notification`, `IdempotencyKey`, `Role`, `StaffScope`.
- [ ] `createOrder(db, input)` returns stable `OrderDTO`; no raw DB leakage; no `customerEmail` exposure; server recalculates all money; `lines` server validated; `prescriptionId`s verified; `address` verified; `payment` verified; `customerEmail` derived; `trackToken` unguessable; `orderNumber`.
- [ ] `placeOrderOnce(callerScope, idempotencyKey, canonicalBody)`, `releaseReservation`, `commitReservation`, `cancelOrder`, `reRouteOrder`, `approvePrescription`, `rejectPrescription`, `assignPrescription`, `reviewPrescription`, `linkPrescriptionOrder`, `recordAudit`.
- [ ] `requireApiRole` + `assertRole` + scope helpers return live server-read identity + `pharmacyId` + `riderId` + `customerEmail`; no stale token authority.
- [ ] Payment provider boundary `createCheckout`, `retrieveCheckout`, `handleWebhook`, `createRefund`, `getReceipt`, `reconcile`; no direct provider calls in components.
- [ ] `NotificationService.send`, `RiderDispatch`, `FileStorage.put/get/sign/delete`, `MalwareScanner.scan`, `PharmacyMatcher.find`, `PrescriptionValidator.check`.
- [ ] Keep current public routes + API compatibility; version new breaking APIs; migrate web + mobile + tests + docs together; preserve `PaymentMethod`, `ORDER_STATES`, `Role`, `CartItem`, `Offer`, `Prescription`, `Order` shared types or intentionally version them.

---

# PART G — BLOCKERS / EXTERNAL DECISIONS REQUIRED

1. **Payment provider + market:** choose Stripe/PayFast/JazzCash/EasyPaisa/Raast/1LINK/bank/local gateway; verify Pakistan + PKR + pharmacy payout + COD + refunds; supply no secrets in chat. If no provider, deliver Option 1 COD only with payment UI honest.
2. **Legal/clinical:** licensed pharmacist + Pakistani pharmacy/pharmacy-law + data-privacy + consumer-protection review; prescription scheduling + storage + verification + dispensing + retention + delivery rules; no automatic substitutions.
3. **Resend + verified sender** for real email; or choose other auth + email + notification provider.
4. **Vercel Blob private token** for prescription storage; separate encryption + scan + retention decisions.
5. **Real pharmacy + pharmacist + rider data + verified staff identities;** seeded `@medswift.local` identities are not production staff; no invented verification.
6. **Real pharmacy addresses + pickup/delivery areas + operating hours + pricing + COD policy + matching rules.**
7. **EAS + iOS + Android + push credentials + project id + store accounts;** Resend optional/later; EAS Project ID optional only for demo, required for production push/build.
8. **External prescription malware scanning service** if not already available; don't claim scanning.
9. **Backup + retention + incident + privacy + support + operational policies;** production data must not be exposed to public demo.

---

# PART H — FINAL ENGINEERING REPORT TEMPLATE

1. Audit; implemented vs partial vs missing vs blocked; technology + architecture.
2. Contributions per agent; files; conflicts; lead integration.
3. Database schema + relationships + migrations + indexes + safety + data preservation + rollback.
4. API changes + contracts + mobile/web compatibility + security.
5. Real features walkthrough per customer/pharmacy/pharmacist/rider/admin + mobile; no demo data.
6. Payments + COD + refunds + reconciliation + provider config + webhook verification; no secrets.
7. Security + prescription privacy + RBAC + audit + retention + scans + test evidence + unresolved risks.
8. Testing commands + output + failures + regressions + staging + production verification.
9. Environment + third-party services + ops + runbooks + monitoring + backup + release + rollback + migration steps.
10. Outstanding P0/P1/P2/P3 + blockers + production readiness + professional verification required.
11. Nothing pushed/deployed/migrated on shared production without explicit authorization.
