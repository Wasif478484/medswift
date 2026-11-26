import { useMemo, useState } from 'react'
import {
  MEDICINES,
  PHARMACIES,
  formatPKR,
  stockStatus,
} from '../data'
import {
  Badge,
  Eta,
  PackTile,
  PaymentLabel,
  RouteMap,
  Stars,
  Verified,
} from '../components'
import { ICON_NAMES, Icon } from '../icons'

/* ------------------------------------------------------------------ */
/* Token reference data — values are read from :root at render time    */
/* ------------------------------------------------------------------ */

const COLOR_GROUPS: {
  title: string
  tokens: { name: string; token: string; note: string }[]
}[] = [
  {
    title: 'Surface',
    tokens: [
      { name: 'Paper', token: '--paper', note: 'Page background' },
      { name: 'Paper 2', token: '--paper-2', note: 'Alternate band' },
      { name: 'Surface', token: '--surface', note: 'Cards and panels' },
      { name: 'Surface 2', token: '--surface-2', note: 'Nested rows' },
      { name: 'Line', token: '--line', note: 'Hairline borders' },
      { name: 'Line strong', token: '--line-strong', note: 'Hover borders' },
    ],
  },
  {
    title: 'Ink',
    tokens: [
      { name: 'Ink', token: '--ink', note: 'Headings, primary text' },
      { name: 'Ink 2', token: '--ink-2', note: 'Body text' },
      { name: 'Muted', token: '--muted', note: 'Secondary text' },
      { name: 'Muted 2', token: '--muted-2', note: 'Captions and meta' },
      { name: 'Navy', token: '--navy', note: 'Footer, ink buttons' },
      { name: 'Navy 2', token: '--navy-2', note: 'Ink button hover' },
    ],
  },
  {
    title: 'Brand',
    tokens: [
      { name: 'Brand', token: '--brand', note: 'Primary actions, links' },
      { name: 'Brand deep', token: '--brand-deep', note: 'Pressed state' },
      { name: 'Brand soft', token: '--brand-soft', note: 'Selected backgrounds' },
      { name: 'Accent', token: '--accent', note: 'Rx flag, alerts' },
      { name: 'Accent soft', token: '--accent-soft', note: 'Rx background' },
    ],
  },
  {
    title: 'Signal',
    tokens: [
      { name: 'Success', token: '--success', note: 'In stock, delivered' },
      { name: 'Success soft', token: '--success-soft', note: 'Success background' },
      { name: 'Warning', token: '--warning', note: 'Low stock, expiry' },
      { name: 'Warning soft', token: '--warning-soft', note: 'Warning background' },
    ],
  },
]

const SHAPE_TOKENS = [
  { name: 'radius-sm', token: '--radius-sm', note: 'Inputs, small chips' },
  { name: 'radius', token: '--radius', note: 'Cards, buttons' },
  { name: 'radius-lg', token: '--radius-lg', note: 'Panels, modals' },
  { name: 'radius-xl', token: '--radius-xl', note: 'Sheets, big cards' },
]

const SHADOW_TOKENS = [
  { name: 'shadow-xs', token: '--shadow-xs', note: 'Resting cards' },
  { name: 'shadow-sm', token: '--shadow-sm', note: 'Hover lift' },
  { name: 'shadow-md', token: '--shadow-md', note: 'Drawers, popovers' },
  { name: 'shadow-lg', token: '--shadow-lg', note: 'Modals, dock' },
]

const TYPE_ROWS = [
  {
    cls: 'sys-type sys-type--d1',
    label: 'Display · H1',
    spec: 'Fraunces 500 · clamp(2.75rem, 5.4vw, 4.75rem) · 1.04 · -0.035em',
    sample: 'Genuine medicine.',
  },
  {
    cls: 'sys-type sys-type--d2',
    label: 'Display · H2',
    spec: 'Fraunces 500 · clamp(2rem, 3.6vw, 3.25rem) · 1.04 · -0.035em',
    sample: 'Start with what you need.',
  },
  {
    cls: 'sys-type sys-type--d3',
    label: 'Display · H3',
    spec: 'Fraunces 500 · clamp(1.5rem, 2.2vw, 2rem) · 1.04 · -0.035em',
    sample: 'Put your shelves online.',
  },
  {
    cls: 'sys-type sys-type--body',
    label: 'Body',
    spec: 'Schibsted Grotesk 400 · 16px · 1.55',
    sample: 'Search live stock across licensed pharmacies in Karachi.',
  },
  {
    cls: 'sys-type sys-type--lead',
    label: 'Lead',
    spec: 'Schibsted Grotesk 400 · 17px · 1.65 · max 48ch',
    sample: 'Every result comes from a live shelf count at an open pharmacy.',
  },
  {
    cls: 'sys-type sys-type--small',
    label: 'Small',
    spec: 'Schibsted Grotesk 400 · 13px · 1.5',
    sample: 'Stock counts are updated by each pharmacy as it dispenses.',
  },
  {
    cls: 'sys-type sys-type--mono',
    label: 'Mono label',
    spec: 'IBM Plex Mono 500 · 11px · 1.4 · 0.14em · uppercase',
    sample: 'Delivering to · Gulshan-e-Iqbal',
  },
]

const BADGE_TONES: { tone: 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'brand' | 'rx'; label: string }[] = [
  { tone: 'neutral', label: 'Neutral' },
  { tone: 'ok', label: 'Open now' },
  { tone: 'warn', label: 'Low stock' },
  { tone: 'danger', label: 'Rejected' },
  { tone: 'info', label: 'Matched' },
  { tone: 'brand', label: 'New order' },
  { tone: 'rx', label: 'Prescription' },
]

const DO_RULES = [
  'Use Fraunces for page titles and section headings only.',
  'Keep body text at 16px with 1.55 line height or looser.',
  'Label every icon-only control with aria-label.',
  'Show live state with colour plus a word — never colour alone.',
  'Keep primary actions cobalt; ink is for utility and navigation.',
]

const DONT_RULES = [
  'Never set body copy in the mono face or the display serif.',
  'Never use a pure dark colour - use the ink token.',
  'Never animate on scroll; motion answers a user action.',
  'Never hide stock, licence or payment state behind a tooltip.',
  'Never add a colour token without a soft background pair.',
]

/* ------------------------------------------------------------------ */

function Section({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string
  title: string
  lead?: string
  children: React.ReactNode
}) {
  return (
    <section className="sys-section">
      <div className="section-head">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2 className="display">{title}</h2>
        </div>
        {lead && <p className="section-lead">{lead}</p>}
      </div>
      {children}
    </section>
  )
}

function Spec({ children }: { children: React.ReactNode }) {
  return <span className="sys-spec">{children}</span>
}

export function System({ onHome }: { onHome: () => void }) {
  const colors = useMemo(() => {
    const style = getComputedStyle(document.documentElement)
    const read = (token: string) => style.getPropertyValue(token).trim()
    return COLOR_GROUPS.map((group) => ({
      ...group,
      tokens: group.tokens.map((item) => ({ ...item, value: read(item.token) })),
    }))
  }, [])

  const shapes = useMemo(() => {
    const style = getComputedStyle(document.documentElement)
    return SHAPE_TOKENS.map((item) => ({
      ...item,
      value: style.getPropertyValue(item.token).trim(),
    }))
  }, [])

  const shadows = useMemo(() => {
    const style = getComputedStyle(document.documentElement)
    return SHADOW_TOKENS.map((item) => ({
      ...item,
      value: style.getPropertyValue(item.token).trim(),
    }))
  }, [])

  const [open, setOpen] = useState(true)
  const [rxFilter, setRxFilter] = useState<'all' | 'otc' | 'rx'>('all')
  const [maxKm, setMaxKm] = useState(4)
  const [minRating, setMinRating] = useState(0)
  const [progress, setProgress] = useState(40)

  const medicine = MEDICINES[0]
  const pharmacy = PHARMACIES[0]
  const status = stockStatus(26)

  return (
    <section className="system-page">
      <div className="wrap">
        <button type="button" className="back-link" onClick={onHome}>
          <Icon name="arrow-left" size={16} />
          Back to storefront
        </button>

        <header className="system-head">
          <span className="eyebrow">MedSwift design system</span>
          <h1 className="display">One system, every screen.</h1>
          <p className="section-lead">
            The tokens and components behind the storefront, the three portals
            and the tracking flow. Everything below is rendered live from the
            same CSS the product uses.
          </p>
        </header>

        <Section
          eyebrow="Foundations"
          title="Colour"
          lead="Four families: a warm paper surface, a navy ink scale, one cobalt brand and two status signals. Every soft pair exists so status can sit on a surface without a border."
        >
          <div className="swatch-groups">
            {colors.map((group) => (
              <div className="swatch-group" key={group.title}>
                <h3 className="swatch-group-title">{group.title}</h3>
                <div className="swatch-grid">
                  {group.tokens.map((item) => (
                    <div className="swatch" key={item.token}>
                      <span
                        className="swatch-chip"
                        style={{ background: item.value }}
                      />
                      <strong>{item.name}</strong>
                      <code>{item.value}</code>
                      <span className="swatch-note">{item.note}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          eyebrow="Foundations"
          title="Type"
          lead="Three faces with one job each: Fraunces carries trust in headings, Schibsted Grotesk carries the interface, IBM Plex Mono carries labels and data."
        >
          <div className="type-list">
            {TYPE_ROWS.map((row) => (
              <div className="type-row" key={row.label}>
                <span className={row.cls}>{row.sample}</span>
                <div className="type-meta">
                  <strong>{row.label}</strong>
                  <Spec>{row.spec}</Spec>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          eyebrow="Foundations"
          title="Shape, depth and motion"
          lead="A four-step radius scale, four shadows and two easings. Motion is short, eased out, and always optional under reduced-motion."
        >
          <div className="shape-grid">
            {shapes.map((item) => (
              <div className="shape-cell" key={item.token}>
                <span className="shape-box" style={{ borderRadius: item.value }} />
                <strong>{item.name}</strong>
                <Spec>{item.value}</Spec>
                <span className="swatch-note">{item.note}</span>
              </div>
            ))}
          </div>
          <div className="shape-grid">
            {shadows.map((item) => (
              <div className="shape-cell" key={item.token}>
                <span className="shape-box shape-box--flat" style={{ boxShadow: item.value }} />
                <strong>{item.name}</strong>
                <Spec>{item.value}</Spec>
                <span className="swatch-note">{item.note}</span>
              </div>
            ))}
          </div>
          <div className="ease-grid">
            <div className="ease-cell">
              <strong>--ease</strong>
              <Spec>cubic-bezier(0.23, 1, 0.32, 1)</Spec>
              <span className="ease-bar ease-bar--a" />
              <span className="swatch-note">Hover, borders, small state</span>
            </div>
            <div className="ease-cell">
              <strong>--ease-out</strong>
              <Spec>cubic-bezier(0.16, 1, 0.3, 1)</Spec>
              <span className="ease-bar ease-bar--b" />
              <span className="swatch-note">Sheets, modals, page change</span>
            </div>
          </div>
        </Section>

        <Section
          eyebrow="Components"
          title="Buttons"
          lead="Cobalt for the one primary action on a view, ink for utility, ghost for the alternative. Disabled keeps the shape and drops the colour."
        >
          <div className="btn-row">
            <button type="button" className="btn btn-primary">
              Place order <Icon name="arrow-right" size={16} />
            </button>
            <button type="button" className="btn btn-ink">
              Check stock
            </button>
            <button type="button" className="btn btn-ghost">
              Reject order
            </button>
            <button type="button" className="text-link">
              View all <Icon name="arrow-right" size={15} />
            </button>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-sm">
              Add <Icon name="plus" size={15} />
            </button>
            <button type="button" className="btn btn-ink btn-sm">
              Accept order
            </button>
            <button type="button" className="btn btn-ghost btn-sm">
              Restock
            </button>
            <button type="button" className="btn btn-primary" disabled>
              Place order
            </button>
            <button type="button" className="btn btn-ghost" disabled>
              Closed
            </button>
          </div>
          <Spec>
            Sizes: default 44px · sm 34px. Minimum tap target 40px on touch.
          </Spec>
        </Section>

        <Section
          eyebrow="Components"
          title="Status and labels"
          lead="Badges carry state in words, stock badges carry live counts, and the mono eyebrow marks a section before the heading speaks."
        >
          <div className="chip-row">
            {BADGE_TONES.map((item) => (
              <Badge tone={item.tone} key={item.tone}>
                {item.label}
              </Badge>
            ))}
          </div>
          <div className="chip-row">
            <span className="stock-badge stock-badge--ok">
              <span className="live-dot" aria-hidden="true" />26 in stock
            </span>
            <span className="stock-badge stock-badge--warn">
              <span className="live-dot" aria-hidden="true" />4 left
            </span>
            <span className="stock-badge stock-badge--muted">
              <span className="live-dot" aria-hidden="true" />Out of stock
            </span>
            <span className="filter-chip">
              Panadol 500 mg <Icon name="x" size={13} />
            </span>
            <span className="store-status">
              <span className="live-dot" aria-hidden="true" />Store open
            </span>
          </div>
          <div className="chip-row">
            <Verified />
            <Stars rating={4.8} reviews={312} />
            <Stars rating={4.6} compact />
            <span className="offer-meta">
              <span><Icon name="clock" size={14} /> <Eta km={1.2} /></span>
            </span>
            <span className="pay-tag"><PaymentLabel payment="cod" /></span>
            <span className="pay-tag"><PaymentLabel payment="card" /></span>
            <span className="pay-tag"><PaymentLabel payment="wallet" /></span>
          </div>
        </Section>

        <Section
          eyebrow="Components"
          title="Inputs"
          lead="Controls are quiet: one border, one radius, cobalt only on focus and selection. Filters live in a rail on desktop and a sheet on mobile."
        >
          <div className="sys-controls">
            <div className="filter-block">
              <label className="switch-row">
                <span>
                  <strong>Open now</strong>
                  <small>Hide closed pharmacies</small>
                </span>
                <input
                  type="checkbox"
                  className="switch"
                  checked={open}
                  onChange={(event) => setOpen(event.target.checked)}
                />
              </label>
            </div>

            <div className="filter-block">
              <div className="filter-label">
                <strong>Distance</strong>
                <span>{maxKm} km</span>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                step="1"
                value={maxKm}
                onChange={(event) => setMaxKm(Number(event.target.value))}
                aria-label="Maximum distance in kilometres"
              />
            </div>

            <div className="filter-block">
              <div className="filter-label"><strong>Rating</strong></div>
              <div className="radio-list">
                {[
                  { value: 0, label: 'Any rating' },
                  { value: 4.5, label: '4.5 and above' },
                  { value: 4, label: '4.0 and above' },
                ].map((option) => (
                  <label className="radio-row" key={option.value}>
                    <input
                      type="radio"
                      name="sys-rating"
                      checked={minRating === option.value}
                      onChange={() => setMinRating(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="filter-block">
              <div className="filter-label"><strong>Prescription</strong></div>
              <div className="segmented segmented--full">
                {([
                  { value: 'all', label: 'All' },
                  { value: 'otc', label: 'OTC' },
                  { value: 'rx', label: 'Rx' },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={rxFilter === option.value ? 'is-active' : ''}
                    aria-pressed={rxFilter === option.value}
                    onClick={() => setRxFilter(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-block">
              <div className="filter-label"><strong>Sort</strong></div>
              <label className="sort-select">
                <span className="sr-only">Sort results</span>
                <select defaultValue="best" aria-label="Sort results">
                  <option value="best">Best match</option>
                  <option value="cheapest">Lowest price</option>
                  <option value="fastest">Fastest delivery</option>
                </select>
                <Icon name="chevron-down" size={14} />
              </label>
            </div>
          </div>
        </Section>

        <Section
          eyebrow="Components"
          title="Cards and data"
          lead="The KPI tile answers one question, the offer row compares one medicine across pharmacies, and the map shows where an order actually is."
        >
          <div className="kpi-grid">
            <div className="kpi">
              <span className="kpi-label">New orders</span>
              <strong>3</strong>
              <span className="kpi-foot"><Icon name="clock" size={14} /> Need a decision</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Revenue today</span>
              <strong>{formatPKR(48250)}</strong>
              <span className="kpi-foot kpi-foot--ok"><Icon name="trend" size={14} /> 12% vs last week</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Low stock</span>
              <strong>4</strong>
              <span className="kpi-foot kpi-foot--warn"><Icon name="alert" size={14} /> Below 10 units</span>
            </div>
            <div className="kpi">
              <span className="kpi-label">Store rating</span>
              <strong>4.8</strong>
              <span className="kpi-foot"><Icon name="star" size={14} /> 312 reviews</span>
            </div>
          </div>

          <div className="pack-row">
            <PackTile medicine={medicine} size="sm" />
            <PackTile medicine={medicine} size="md" />
            <PackTile medicine={medicine} size="lg" />
            <Spec>Pack tiles: sm 44 · md 72 · lg 96 — a real box, never an icon</Spec>
          </div>

          <article className="offer">
            <div className="offer-pack">
              <PackTile medicine={medicine} size="lg" />
              {medicine.rx && <span className="rx-flag">Rx</span>}
            </div>
            <div className="offer-main">
              <div className="offer-title-row">
                <h2>{medicine.name}</h2>
                {medicine.rx && <Badge tone="rx">Prescription</Badge>}
              </div>
              <p className="offer-salt">
                {medicine.salt} · {medicine.form} · {medicine.pack}
              </p>
              <div className="offer-pharmacy">
                <span className="offer-store">{pharmacy.name}</span>
                <Verified />
                <span aria-hidden="true">·</span>
                <span>{pharmacy.area}</span>
              </div>
              <div className="offer-meta">
                <Stars rating={pharmacy.rating} compact />
                <span>1.2 km</span>
                <span><Icon name="clock" size={14} /> <Eta km={1.2} /></span>
                <Badge tone="ok">Open now</Badge>
              </div>
            </div>
            <div className="offer-buy">
              <strong className="offer-price">
                {formatPKR(pharmacy.stock[medicine.id].price)}
              </strong>
              <span className={`stock-badge stock-badge--${status.tone}`}>
                <span className="live-dot" aria-hidden="true" />
                {status.label}
              </span>
              <button type="button" className="btn btn-primary btn-sm offer-add">
                Add <Icon name="plus" size={15} />
              </button>
            </div>
          </article>

          <div className="sys-map">
            <div className="sys-map-head">
              <div>
                <strong>Route map</strong>
                <Spec>progress 0–100 drives the marker and the drawn route</Spec>
              </div>
              <span className="eyebrow">{Math.round(progress)}%</span>
            </div>
            <RouteMap
              progress={progress}
              meta={`${(2.4 * (1 - progress / 100)).toFixed(1)} km · ${Math.max(1, Math.round(4 * (1 - progress / 100)))} min`}
              startLabel="Amin Pharmacy"
              endLabel="Gulshan Block 6"
            />
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={progress}
              onChange={(event) => setProgress(Number(event.target.value))}
              aria-label="Route progress"
            />
          </div>
        </Section>

        <Section
          eyebrow="Components"
          title="Feedback"
          lead="Confirmation is a drawn check, not a confetti burst. Empty states say what happened and give one next step."
        >
          <div className="feedback-grid">
            <div className="feedback-cell">
              <span className="success-mark" aria-hidden="true">
                <svg viewBox="0 0 48 48">
                  <circle cx="24" cy="24" r="21" />
                  <path d="M14 24l7 7 14-14" />
                </svg>
              </span>
              <strong>Success</strong>
              <Spec>Drawn check, 0.5s, plays once on mount</Spec>
            </div>
            <div className="feedback-cell">
              <div className="toast toast--ok">
                <span className="toast-icon"><Icon name="check" size={15} /></span>
                <span>Order MS-2481 accepted.</span>
              </div>
              <strong>Toast</strong>
              <Spec>role=status, auto-dismiss, bottom left above the dock</Spec>
            </div>
            <div className="feedback-cell">
              <div className="empty-state">
                <span className="empty-icon"><Icon name="search" size={26} /></span>
                <h2>Nothing in stock</h2>
                <p>Try a wider distance or upload your prescription.</p>
              </div>
              <strong>Empty state</strong>
              <Spec>Icon, one sentence, one primary action</Spec>
            </div>
          </div>
        </Section>

        <Section
          eyebrow="Components"
          title="Icons"
          lead="A single 24px outline set, 1.8 stroke, drawn for this project. Icons never carry meaning on their own — a label or aria-label always follows."
        >
          <div className="icon-grid">
            {ICON_NAMES.map((name) => (
              <div className="icon-cell" key={name}>
                <Icon name={name} size={20} />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="Rules" title="How to use it">
          <div className="rules-grid">
            <div className="rule-col rule-col--do">
              <h3><Icon name="check" size={16} /> Do</h3>
              <ul>
                {DO_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
            <div className="rule-col rule-col--dont">
              <h3><Icon name="x" size={16} /> Don’t</h3>
              <ul>
                {DONT_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="sys-foot">
            Source of truth: <code>src/index.css</code> (tokens and type),
            <code> src/styles/*.css</code> (components), this page renders them
            live. Full spec in <code>DESIGN.md</code>.
          </p>
        </Section>
      </div>
    </section>
  )
}
