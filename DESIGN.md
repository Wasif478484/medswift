# MedSwift Design System

The visual and interaction system behind the MedSwift prototype: a multi-sided
medicine marketplace for customers, pharmacies, riders and admins in Karachi.

**Live reference:** the prototype's System page was reached at
`http://localhost:5173/#system`. The Next.js app runs at
`http://localhost:3000`; the live token gallery is reintroduced as a
development-only page by ticket #11.

**Source of truth**

| Layer | File |
|---|---|
| Primitive tokens (raw colour values) | `src/styles/tokens/primitives.css` |
| Semantic tokens (purpose, themes) | `src/styles/tokens/semantic.css` |
| Component tokens (the surface components style against) | `src/styles/tokens/components.css` |
| Token check | `scripts/validate-tokens.mjs` (`npm run validate:tokens`) |
| Primitives (buttons, badges, header, footer, modal, dock) | `src/styles/base.css` |
| Screen layouts (home, search, track) | `src/styles/home.css`, `src/styles/screens.css` |
| Portal layouts (pharmacy, rider, admin) | `src/styles/portal.css`, `src/styles/portals-extra.css` |
| Design-system page | `src/styles/system.css` |
| Icons (43, hand-drawn SVG) | `src/icons.tsx` |
| Shared components | `src/components.tsx` |

Tokens are three layers: **primitive** holds raw values, **semantic** gives them
purpose and flips them for dark mode, **component** gives components a narrow
surface to style against. Components never define a raw colour. `npm test`
checks the validator itself; `npm run validate:tokens` fails on hex, `rgb()`,
`hsl()` and named colours outside the token directory. Translucent `rgba()`
overlays are allowed as alpha effects.

---

## 1. Principles

1. **Modern apothecary.** Warm paper surfaces and a serif display face carry
   the trust of a neighbourhood chemist; cobalt and mono labels carry the
   precision of a logistics product. Neither wins alone.
2. **State is shown in words.** Stock, licence, payment and order status always
   pair a colour with a word or number. Colour alone never carries meaning.
3. **Motion answers a user action.** No scroll-triggered animation anywhere.
   Transitions confirm (success check), orient (page change, tab indicator) or
   feedback (hover, press). Everything respects `prefers-reduced-motion`.
4. **One primary action per view.** Cobalt is reserved for it. Ink is utility,
   ghost is the alternative, and disabled keeps the shape while dropping colour.
5. **Real objects, not metaphors.** Medicine packs render as pack tiles (a
   drawn box), never generic icons. The route map shows where an order is.

## 2. Colour

Four families, all defined as CSS custom properties in `:root`.

### Surface

| Token | Value | Use |
|---|---|---|
| `--paper` | `#f6f4ee` | Page background |
| `--paper-2` | `#efede5` | Alternate band |
| `--surface` | `#ffffff` | Cards, panels, drawers |
| `--surface-2` | `#f9f8f3` | Nested rows, code chips |
| `--line` | `#e2e0d6` | Hairline borders |
| `--line-strong` | `#cbd0c9` | Hover borders |

### Ink

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0d1b2a` | Headings, primary text (never pure black) |
| `--ink-2` | `#253646` | Body text |
| `--muted` | `#5b6a77` | Secondary text |
| `--muted-2` | `#7c8893` | Captions, meta |
| `--navy` | `#0a1a2f` | Footer, ink buttons, dock |
| `--navy-2` | `#10253f` | Ink button hover |

### Brand

| Token | Value | Use |
|---|---|---|
| `--brand` | `#1746d1` | Primary actions, links, focus, selection |
| `--brand-deep` | `#1036a6` | Pressed state |
| `--brand-soft` | `#e9eefc` | Selected backgrounds, chips |
| `--accent` | `#e5382c` | Rx flag, alerts, logo accent |
| `--accent-soft` | `#fde9e6` | Rx background |

### Signal

| Token | Value | Use |
|---|---|---|
| `--success` / `--success-soft` | `#0b7550` / `#e2f3eb` | In stock, delivered, open |
| `--warning` / `--warning-soft` | `#916000` / `#fdf1d8` | Low stock, expiry |

**Rule:** every colour token that appears as text on a surface has a `-soft`
background pair. New token without a soft pair = incomplete.

Badge tones: `neutral`, `ok`, `warn`, `danger`, `info`, `brand`, `rx` —
rendered by `<Badge tone>`, seven total, each with word + tinted background.

### Dark mode

`[data-theme='dark']` in `src/index.css` overrides the **semantic tokens**, not
component CSS — screens need no theme-specific rules. Toggle via the moon/sun
button in the demo dock; the choice persists in `localStorage` under
`medswift-theme` and otherwise follows `prefers-color-scheme`.

| Light → dark | Light | Dark | Why |
|---|---|---|---|
| `--paper` | `#f6f4ee` | `#0b1422` | Page recedes, surfaces lift |
| `--surface` | `#ffffff` | `#16243a` | Elevated card, not black |
| `--ink` | `#0d1b2a` | `#f3f6fa` | Text inverts with a blue cast |
| `--line` | `#e2e0d6` | `#2b3b51` | Hairlines stay visible, not loud |
| `--brand` | `#1746d1` | `#7ba3ff` | Brightened for contrast on dark |
| `--success` | `#0b7550` | `#4ccb96` | Signal stays legible |

Supporting tokens for inverse text (`--on-brand`, `--on-ink`, `--on-signal`),
soft pairs, borders and the route map all flip with the theme. Physical paper
props — `.rx-paper` and the medicine `.pack` — keep their own local palette so
they still read as paper boxes. Never hardcode a surface or border colour in a
new component; use a token or both themes will drift.

## 3. Typography

Three faces, one job each, loaded from Google Fonts in `index.html`.

| Face | Token | Job |
|---|---|---|
| **Fraunces** | `--font-display` | Page titles, section headings only |
| **Schibsted Grotesk** | `--font-sans` | All interface and body text |
| **IBM Plex Mono** | `--font-mono` | Eyebrow labels, specs, data, code |

Scale (fluid `clamp()` values, defined in `index.css`):

| Role | Spec |
|---|---|
| Display H1 | Fraunces 500 · `clamp(2.75rem, 5.4vw, 4.75rem)` · 1.04 · `-0.035em` |
| Display H2 | Fraunces 500 · `clamp(2rem, 3.6vw, 3.25rem)` · 1.04 · `-0.035em` |
| Display H3 | Fraunces 500 · `clamp(1.5rem, 2.2vw, 2rem)` · 1.04 · `-0.035em` |
| Body | Schibsted 400 · 16px · 1.55 |
| Lead | Schibsted 400 · 17px · 1.65 · max 48ch |
| Small | Schibsted 400 · 13px · 1.5 |
| Mono label | Plex Mono 500 · 11px · 1.4 · `0.14em` · uppercase (`.eyebrow`) |

**Rules:** body never in mono or Fraunces; mono never for prose; section
headings always preceded by a mono `.eyebrow`.

## 4. Shape, depth, motion

| Radius | Value | Use |
|---|---|---|
| `--radius-sm` | 9px | Inputs, chips, small cells |
| `--radius` | 14px | Cards, buttons, panels |
| `--radius-lg` | 20px | Modals, big panels |
| `--radius-xl` | 30px | Sheets, hero cards |

| Shadow | Value | Use |
|---|---|---|
| `--shadow-xs` | `0 1px 2px rgba(13,27,42,.05)` | Resting cards |
| `--shadow-sm` | `0 6px 18px -8px rgba(13,27,42,.14)` | Hover lift |
| `--shadow-md` | `0 18px 44px -24px rgba(13,27,42,.3)` | Drawers, popovers |
| `--shadow-lg` | `0 40px 90px -40px rgba(10,26,47,.45)` | Modals, dock |

Motion tokens:

- `--ease` = `cubic-bezier(.23, 1, .32, 1)` — hover, borders, small state.
- `--ease-out` = `cubic-bezier(.16, 1, .3, 1)` — sheets, modals, page change.
- Durations: 140–200ms for state, 300–500ms for overlays, 0.5s for the success
  check draw.
- Patterns (Transitions UI): success check draw-in, number pop-in, toast/modal
  entrance, page change fade, hover link arrow slide, tab indicator slide.
- `prefers-reduced-motion: reduce` disables all of it.

## 5. Spacing and layout

- Page gutter: `--wrap` max-width container, 24px side padding (20px mobile).
- Header height: `--header-h` = 76px, sticky, `rgba` paper at 0.97 + blur.
- Section rhythm: 56–96px vertical padding; `.section-head` pairs heading left
  with `.section-lead` right (stacks under 900px).
- Grids collapse at three breakpoints: **1100px** (portal two-columns → one),
  **900px** (nav → hamburger, rails → sheets), **640px** (type step-down,
  card padding).
- Admin/portal tables scroll horizontally inside `.table-wrap`
  (`contain: paint`) — the page itself never scrolls sideways.

## 6. Components

Full live inventory on `#system`. Summary:

**Actions** — `.btn btn-primary | btn-ink | btn-ghost`, sizes default (44px)
and `btn-sm` (34px), `disabled` keeps shape/drops colour, `.text-link` for
inline navigation, min 40px tap target on touch.

**Status** — `<Badge>` (7 tones), `.stock-badge` with live-dot + count
(ok/warn/muted), `.store-status`, `.filter-chip`, `.rx-flag`, `<Verified>`,
`<Stars>`.

**Inputs** — `.switch` (toggle), `input[type=range]` with `accent-color`,
`.radio-row`, `.segmented` (tab group with sliding indicator), `.sort-select`,
`.dropzone` (Rx / CSV upload), focus ring in `--brand` everywhere.

**Data** — `.kpi` tile (label / value / foot), `.offer` row (pack tile +
details + price/stock/action footer), `.pack` tile (sm 44 · md 72 · lg 96),
`<RouteMap>` (progress 0–100 drives marker + drawn route), `.week-chart`
bars, health bars.

**Feedback** — `.toast` (`role=status`, auto-dismiss, above the dock),
`.modal` (focus trap, Escape, backdrop), `.empty-state` (icon + one sentence +
one action), `.success-mark` (SVG check drawn once on mount), skeleton-free
loading (demo data is synchronous).

**Chrome** — `.site-header` (sticky, blur), mobile slide-in menu (opaque),
`.site-footer` (navy), `.demo-dock` (fixed bottom-center role switcher —
prototype control, not product UI).

**Icons** — 43 outline icons, 24 viewBox, 1.8 stroke, hand-drawn in
`icons.tsx`. Always paired with a label or `aria-label`; never the sole
meaning-bearer.

## 7. Accessibility

- Every icon-only control has `aria-label`; decorative SVGs `aria-hidden`.
- Focus visible in `--brand` on all interactive elements; modals trap focus
  and restore it on close.
- Live regions: toasts `role=status aria-live=polite`; state changes announced.
- Contrast: ink on paper >13:1, muted on paper ~5.5:1, white on cobalt >7:1.
- Reduced motion honoured globally.
- Colour never the only signal (Principle 2).

## 8. Do / Don't

**Do**

- Use Fraunces for page and section headings only.
- Keep body at 16px / 1.55 or looser.
- Show state as colour **plus** word or number.
- Keep one cobalt primary action per view.
- Pair every colour token with a soft background variant.

**Don't**

- Set body copy in the mono face or the display serif.
- Use pure black — ink is `#0d1b2a`.
- Animate on scroll.
- Hide stock, licence or payment state behind a tooltip.
- Add a colour token without a soft pair, or a radius outside the 4-step scale.
