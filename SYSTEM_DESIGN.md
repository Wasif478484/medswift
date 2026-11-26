# MedSwift Pharmacy Network — System Design

Object-oriented analysis and design document for the MedSwift prototype. It
describes the simulated system, its domain objects, state machines and code
responsibilities. Visual tokens and component styling are documented in
`DESIGN.md` and are not repeated here. Every identifier, state value and
handler below is taken from the source files listed in §8.

## 1. Scope & assumptions

The prototype is a client-side simulation of a multi-sided medicine delivery
network in Karachi. It models four actors, each reachable as a screen:

- **Customer** — storefront (`home`, `search`, `track`): browse static stock
  offers, build a basket, check out and watch an order progress.
- **Pharmacy** — `pharmacy` portal: accept/reject incoming orders, mark them
  ready, hand them to a rider, toggle store open/closed, restock, view
  static weekly insights.
- **Rider** — `rider` portal: toggle online/offline, accept a nearby job,
  advance pickup → drop-off, see static earnings and weekly deliveries.
- **Admin** — `admin` portal: review licence verifications, request changes,
  resolve flagged items, view static network-health figures.

Assumptions, stated explicitly because they bound every claim in this document:

- All catalogue and network data is **static demo data** in `src/data.ts`
  (12 medicines, 5 pharmacies, 6 portal orders, 4 verifications, 2 flags).
- There is **no backend, no authentication and no application persistence**.
  All mutable business state lives in React `useState` hooks in `App.tsx` and
  resets on reload. The only value stored across reloads is the UI theme choice
  (`medswift-theme` in `localStorage`, seeded from `prefers-color-scheme` in
  `src/main.tsx`). Files chosen in `RxModal` and the pharmacy "Upload stock (Excel)" control
  are used only to display a file name and a toast; file contents are never
  read, uploaded or stored.
- Checkout is a demo: `CartDrawer` states "Demo checkout — no payment is
  taken"; methods `cod`, `card`, `wallet` only set `Order.payment`.
- The network is a pilot: three `AreaId` values (`gulshan`, `dha`, `clifton`),
  delivered via `AREAS`. Any larger "240+ pharmacies" style figures in the
  storefront are copy, not data.

## 2. System context & boundaries

**In scope (simulated inside the browser):** medicine catalogue and per-pharmacy
stock tables; distance- and ETA-based offer search and sorting; a single-pharmacy
basket with quantity limits and an Rx gate; order creation and a six-step
tracking state machine; pharmacy order processing and inventory overrides;
rider job acceptance and a two-stage delivery; admin verification and flag
queues; toast feedback.

**Out of scope (external systems, all NOT implemented):** payment gateways,
regulator/licence databases, real-time inventory feeds, rider GPS or routing
services, user accounts and identity providers, notifications (email/SMS/push),
server-side order matching, and any database. Actions labelled "(demo)" in the
UI — message rider, view receipt, generate report, open route, contact rider —
only call `onToast`.

**Prototype-only control:** `DemoDock` in `src/components.tsx` is a fixed
bottom role switcher (`Customer`, `Pharmacy`, `Rider`, `Admin`, `System`). It is
explicitly a prototype control, not product UI. The `System` screen renders the
design system live from CSS custom properties (see `DESIGN.md`); it is not an
actor-facing business screen. The three portals and the storefront share no
login boundary — switching roles in the dock is the only "authentication".

## 3. Architecture

React 19 + TypeScript + Vite (entry `src/main.tsx`, config `vite.config.ts`).
Layers:

| Layer | Files | Responsibility |
|---|---|---|
| Entry / shell | `src/main.tsx`, `src/App.tsx` | Mount, hash routing, all mutable application state and event handlers |
| Domain data + helpers | `src/data.ts`, `src/types.ts` | Types, constants, seed arrays, derived query helpers |
| Shared UI | `src/components.tsx`, `src/icons.tsx` | Header, footer, modal, toast, cart drawer, stepper, route map, demo dock, 43 SVG icons |
| Screens | `src/screens/Home.tsx`, `Search.tsx`, `Track.tsx`, `Pharmacy.tsx`, `Rider.tsx`, `Admin.tsx`, `System.tsx` | Presentation and local (screen-only) UI state |
| Styles | `src/index.css`, `src/App.css`, `src/styles/*.css` | Tokens, layout, components, responsive rules |

Routing is hash-based and hand-rolled in `App.tsx`: `SCREENS` is the allow-list,
`readScreen()` parses `window.location.hash`, two `useEffect`s sync the hash and
listen for `hashchange`, and `go(next)` navigates while closing the cart.
Screens are presentational: props carry data plus callback handlers; all
cross-screen mutations are owned by `App.tsx`. Screen-local state (`filtersOpen`,
`sort`, active tab, the `reviewing` modal target) stays inside the screen.
There is no router library, state-management library or API client — the only
runtime dependencies are `react` and `react-dom` (`package.json`).

## 4. Domain model

One diagram; fields and relationships are as declared in `src/data.ts`,
`src/types.ts` and `src/screens/Admin.tsx`.

```mermaid
classDiagram
    class Medicine {
      id, name, brand, salt, strength
      form: Form, pack, category: Category
      rx: boolean, tone: Tone
    }
    class Pharmacy {
      id, name, monogram, area, address
      rating, reviews, open, hours, verified
      distances: Record~AreaId, number~
      stock: Record~medicineId, StockEntry~
    }
    class StockEntry { price, qty, expiry }
    class Offer {
      medicine, pharmacy, price, qty, expiry
      distanceKm, etaMin
    }
    class CartLine { medicineId, pharmacyId, qty }
    class OrderLine { medicine, qty, price }
    class Order {
      id, pharmacy, lines: OrderLine[]
      subtotal, fee, total
      payment: PaymentMethod, area: AreaId, status: number
    }
    class PortalOrder {
      id, customer, area, items, total
      payment: Cash|Card|Wallet, placed
      status: PortalOrderStatus
    }
    class RiderJob {
      id, pickup, drop, customer
      distanceKm, pay, cash, items
    }
    class Verification {
      id, pharmacy, owner, area
      licence, submitted, notes
    }
    class Flag { id, title, detail, age }

    Medicine "1" -- "0..1" StockEntry : stocked as
    Pharmacy "1" -- "*" StockEntry : stock
    Pharmacy "1" -- "*" Offer : offers
    Medicine "1" -- "*" Offer : offered as
    CartLine "*" -- "1" Medicine : references
    CartLine "*" -- "1" Pharmacy : single pharmacy
    Order "1" -- "*" OrderLine : contains
    OrderLine "*" -- "1" Medicine : references
    Order "*" -- "1" Pharmacy : fulfilled by
    PortalOrder ..> RiderJob : same demo id MS-2481
    Verification ..> Pharmacy : activation gate (simulated)
```

Supporting value types: `Category` (6 names), `Form` (5), `Tone` (4),
`AreaId` (`gulshan` | `dha` | `clifton`), `PaymentMethod`
(`cod` | `card` | `wallet`), `PortalOrderStatus`
(`incoming` | `preparing` | `ready` | `completed`), `SortMode`
(`best` | `cheapest` | `fastest` | `nearest`). UI-only types in
`src/types.ts`: `Screen`, `SearchParams`, `CartLine`, `ToastMessage`.
`Order.status` is a numeric index into `ORDER_STATES`; `PortalOrder.status` is
a string union — two separate state machines, not synchronised in the demo.

## 5. Key flows & state machines

**(a) Browse → cart → checkout → tracking.** `Home`/`Search` call
`offersFor` → `sortOffers` and `onAdd` → `addToCart(medicineId, pharmacyId)`.
`addToCart` blocks zero stock, enforces **one pharmacy per basket** (a different
pharmacy resets the cart with a warning) and caps quantity at `StockEntry.qty`.
`CartDrawer` selects payment, requires a file name when any line has `rx: true`
(`canPlace`), and calls `onPlace` → `placeOrder(payment)`. `placeOrder` computes
`subtotal`, `fee` (`0` when `subtotal >= freeDeliveryOver`, else `deliveryFee`),
generates an `MS-####` id, sets `status: 1`, clears the cart and navigates to
`track`. `Track` displays `ORDER_STATES[status]` and a `Stepper`; the "Advance
status" button calls `advanceOrder()` (`status + 1`, capped at `5`).

Exact `ORDER_STATES` from `src/data.ts`, in index order:

`0 Order placed` → `1 Pharmacy matched` → `2 Pharmacy accepted` →
`3 Ready for pickup` → `4 Out for delivery` → `5 Delivered`.

The demo starts at index 1; index 0 exists for the state machine and headline
arrays but is not produced by checkout. Index 4/5 drive rider visibility in
`Track` (`riderAssigned = status >= 3`, `riderActive = status >= 4`,
`delivered = status >= 5`).

**(b) Pharmacy accept/reject + restock.** `handleOrderAction(id, action)` in
`App.tsx` handles `accept`, `reject`, `ready`, `complete`. `reject` removes the
`PortalOrder` from `pharmacyOrders`; `accept` sets status `incoming → preparing`,
`ready` sets `preparing → ready`, `complete` sets `ready → completed`.
`handleRestock(medicineId)` increments `stockQty[medicineId]` by 24 for
`PHARMACIES[0]`; `handleUploadStock(fileName)` only emits a toast ("42 stock
rows updated (demo)"). `togglePharmacyOpen()` flips `pharmacyOpen`.

**(c) Rider online/accept/advance.** `toggleRiderOnline()` flips `riderOnline`.
`acceptJob(job)` is guarded by `riderOnline && !activeJob`, loads the job from
`riderQueue`, resets `riderStage` to 0 and removes it from the queue.
`advanceJob()` moves stage `0 → 1` ("picked up"), then on the second call adds
`job.pay` to `riderEarnings`, increments `riderDeliveries`, clears `activeJob`
and resets the stage. `Rider.tsx` maps stage 0/1 to route progress 34/72.

**(d) Admin verification and flags.** `AdminPortal` opens a `Modal` via local
`reviewing` state. `approveVerification(id)` and `requestChanges(id)` both
remove the item from `verificationQueue` (only the toast text differs — no
status object is stored). `resolveFlag(id)` removes the flag from `adminFlags`.
All three handlers live in `App.tsx`.

Cross-portal note: customer order advancement, pharmacy order actions and rider
job advancement are **independent demo slices**; there is no matching service
connecting them.

## 6. Data & invariants

`src/data.ts` is the single source of truth for seed data, constants and pure
derived helpers; components call helpers rather than duplicating business
rules:

- `offersFor(query, area, category?)` — joins `MEDICINES` × `PHARMACIES[].stock`,
  matching name/brand/salt/category and producing `Offer` rows with price,
  qty, expiry, `distanceKm` and `etaMin`.
- `sortOffers(offers, mode)` — `cheapest` (price), `fastest` (etaMin),
  `nearest` (distanceKm), and default `best` (`open` desc, then distance, then
  price). Never mutates the input.
- `nearestPharmacies(area)` / `pharmacyDistance(pharmacy, area)` — sort by
  `pharmacy.distances[area]`; `etaFor(km) = round(12 + km * 4)` and
  `etaRange(km)` renders `eta–eta+6 min`.
- `stockStatus(qty)` — `Out of stock` at 0, `Only N left` under 10, else
  `N in stock`; `lowStockFor(pharmacy)` filters `qty < 10`.
- `deliveryFee = 49`, `freeDeliveryOver = 1500`, `formatPKR(value)`.

Mutable during a session (all in `App.tsx`): `screen`, `area`, `query`,
`category`, `pharmacyFilter`, `cart`, `cartOpen`, `rxOpen`, `rxFile`, `toast`,
`order`, `pharmacyOrders`, `pharmacyOpen`, `stockQty`, `riderOnline`,
`activeJob`, `riderStage`, `riderQueue`, `riderEarnings`, `riderDeliveries`,
`verificationQueue`, `adminFlags`. Static for the session: `MEDICINES`,
`PHARMACIES` (including their `stock` and `open` fields), `AREAS`,
`CATEGORIES`, `ORDER_STATES`, all weekly/insight arrays.

Key invariant/limitation: restock writes only to the `stockQty` override read by
`PharmacyPortal`; `offersFor` and `Search` still read the original
`PHARMACIES[].stock`. Likewise `pharmacyOpen` and `riderOnline` affect only
their own portal, not matching in the storefront.

## 7. Quality attributes / trade-offs

- **Accessibility:** icon-only controls carry `aria-label`; decorative SVGs
  `aria-hidden`; `.sr-only` labels for inputs. `Modal` traps Tab focus, closes
  on Escape, locks body scroll and restores previous focus. Toasts use
  `role="status" aria-live="polite"`. Stock, licence and payment state are
  shown as word + colour, never colour alone. Contrast figures and full rules
  are in `DESIGN.md` §7.
- **Responsive:** CSS grids collapse near 1100/1080/1060px (portal and search
  layouts), 900px (navigation → hamburger, rails → sheets), 760px, and
  640/560px (type step-down, card padding). Portal tables scroll inside
  `.table-wrap` so the page never scrolls sideways.
- **Motion:** two easings (`--ease`, `--ease-out`), short durations, and
  patterns named in `DESIGN.md` (success check draw, number pop-in, toast/modal
  entrance, page fade, arrow slide, tab-indicator slide). No scroll-triggered
  animation. `prefers-reduced-motion: reduce` is honoured globally in
  `src/index.css` and in `src/styles/base.css`.
- **Theming:** semantic tokens in `src/index.css` have light and dark values;
  `[data-theme='dark']` switches the whole app (physical paper props — the Rx
  sheet and the medicine packs — keep their own local palette). The dock's
  theme button toggles and persists the choice; it is a prototype control.
- **Trade-offs:** synchronous demo data means no loading/error states; props
  are passed directly from `App.tsx` (no context/store) which is simple but
  couples the shell to every screen; screen-local filters are lost on
  navigation; the portal slices are intentionally not federated into one order
  model.
- **Production seams — NOT implemented:** authentication/role enforcement,
  persistence/database, real inventory and rider GPS, payment processing,
  regulator verification of licences, and notifications (email/SMS/push).
  The Rx upload and Excel import accept file names only; document previews are
  explicitly absent (`Admin.tsx` review disclaimer).

## 8. Traceability

| Requirement / flow | Implementing file(s) |
|---|---|
| Domain types, constants, state values | `src/data.ts`, `src/types.ts` |
| Hash routing, navigation, all mutable state and handlers | `src/App.tsx` |
| Offer search, sorting, ETA, stock helpers | `src/data.ts`; consumed in `src/screens/Home.tsx`, `src/screens/Search.tsx` |
| Basket, Rx gate, delivery fee, payment selection | `src/components.tsx` (`CartDrawer`, `RxModal`); `src/App.tsx` (`addToCart`, `changeQty`, `placeOrder`) |
| Order tracking state machine | `src/App.tsx` (`advanceOrder`), `src/screens/Track.tsx` (`Stepper`, `RouteMap`, `etaText`) |
| Pharmacy accept/reject/ready/complete, store toggle | `src/App.tsx` (`handleOrderAction`, `togglePharmacyOpen`), `src/screens/Pharmacy.tsx` (`OrderCard`) |
| Restock and stock alerts | `src/App.tsx` (`handleRestock`), `src/screens/Pharmacy.tsx` (`stockQty` overrides) |
| Rider online / accept / advance | `src/App.tsx` (`toggleRiderOnline`, `acceptJob`, `advanceJob`), `src/screens/Rider.tsx` |
| Admin verification approve/request-changes, flag resolve | `src/App.tsx` (`approveVerification`, `requestChanges`, `resolveFlag`), `src/screens/Admin.tsx` |
| Prototype role switcher and demo-only controls | `src/components.tsx` (`DemoDock`), `src/screens/Track.tsx` |
| Design-system reference page | `src/screens/System.tsx`, `DESIGN.md`, `src/index.css`, `src/styles/*.css` |
