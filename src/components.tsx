import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  AREAS,
  PAYMENT_LABEL,
  deliveryFee,
  etaRange,
  formatPKR,
  freeDeliveryOver,
} from './data'
import type {
  AreaId,
  Medicine,
  PaymentMethod,
  Pharmacy,
} from './data'
import { Icon, Logo } from './icons'
import type { IconName } from './icons'
import type { Screen } from './types'

/* ------------------------------------------------------------------ */
/* Small primitives                                                    */
/* ------------------------------------------------------------------ */

export function AreaSelect({
  area,
  onChange,
}: {
  area: AreaId
  onChange: (area: AreaId) => void
}) {
  return (
    <label className="area-select">
      <Icon name="pin" size={15} />
      <span className="sr-only">Delivery area</span>
      <select
        value={area}
        onChange={(event) => onChange(event.target.value as AreaId)}
        aria-label="Delivery area"
      >
        {AREAS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.short}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" size={13} className="area-chevron" />
    </label>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'brand' | 'rx'
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

export function Stars({
  rating,
  reviews,
  compact = false,
}: {
  rating: number
  reviews?: number
  compact?: boolean
}) {
  return (
    <span className={`rating${compact ? ' rating--compact' : ''}`}>
      <Icon name="star" size={13} />
      <span>{rating.toFixed(1)}</span>
      {reviews !== undefined && <span className="rating-count">({reviews})</span>}
      <span className="sr-only">out of 5</span>
    </span>
  )
}

export function PackTile({
  medicine,
  size = 'md',
}: {
  medicine: Medicine
  size?: 'sm' | 'md' | 'lg'
}) {
  const shortName = medicine.name.split(' ')[0]
  return (
    <span
      className={`pack pack--${medicine.tone} pack--${size}`}
      aria-hidden="true"
    >
      <span className="pack-brand">{medicine.brand}</span>
      <span className="pack-name">{shortName}</span>
      <span className="pack-strength">{medicine.strength}</span>
      <span className="pack-form">{medicine.form}</span>
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({
  title,
  description,
  children,
  onClose,
  side = false,
  footer,
}: {
  title: string
  description?: string
  children: ReactNode
  onClose: () => void
  side?: boolean
  footer?: ReactNode
}) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const closeHandler = useRef(onClose)
  closeHandler.current = onClose

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeHandler.current()
        return
      }
      if (event.key !== 'Tab' || !cardRef.current) return
      const focusable = Array.from(
        cardRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={cardRef}
        className={`modal-card${side ? ' modal-card--side' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-head">
          <div>
            <h2 id={titleId} className="modal-title">
              {title}
            </h2>
            {description && <p className="modal-desc">{description}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn modal-close"
            aria-label="Close"
            onClick={onClose}
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Toast                                                               */
/* ------------------------------------------------------------------ */

export function Toast({
  message,
  tone = 'ok',
}: {
  message: string
  tone?: 'ok' | 'warn'
}) {
  return (
    <div className={`toast toast--${tone}`} role="status" aria-live="polite">
      <span className="toast-icon">
        <Icon name={tone === 'warn' ? 'alert' : 'check'} size={15} />
      </span>
      <span>{message}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Route map                                                           */
/* ------------------------------------------------------------------ */

const ROUTE =
  'M 82 282 C 146 260 140 206 212 194 S 326 178 354 128 S 392 80 468 66'

const markerPoints = [
  [13, 80],
  [24, 70],
  [38, 59],
  [52, 50],
  [67, 38],
  [85, 18],
]

export function RouteMap({
  progress,
  meta,
  startLabel = 'Amin Pharmacy',
  endLabel = 'Your address',
  className = '',
}: {
  progress: number
  meta?: string
  startLabel?: string
  endLabel?: string
  className?: string
}) {
  const index = Math.min(
    markerPoints.length - 1,
    Math.max(0, Math.round(progress / 20)),
  )
  const [markerX, markerY] = markerPoints[index]

  return (
    <div
      className={`route-map ${className}`.trim()}
      role="img"
      aria-label={`Map preview from ${startLabel} to ${endLabel}, ${Math.round(progress)}% of the route complete.`}
    >
      <svg viewBox="0 0 560 360" className="route-map__svg" aria-hidden="true">
        <rect width="560" height="360" fill="var(--map-bg)" />
        <rect x="28" y="26" width="140" height="86" rx="14" fill="var(--map-block)" />
        <rect x="196" y="22" width="118" height="58" rx="12" fill="var(--map-block)" />
        <rect x="408" y="24" width="124" height="76" rx="14" fill="var(--map-block)" />
        <rect x="48" y="152" width="112" height="72" rx="14" fill="var(--map-block)" />
        <rect x="216" y="132" width="86" height="80" rx="12" fill="var(--map-block)" />
        <rect x="356" y="204" width="146" height="110" rx="18" fill="var(--map-block-2)" />
        <rect x="44" y="258" width="98" height="76" rx="14" fill="var(--map-block)" />
        <rect x="212" y="252" width="94" height="82" rx="14" fill="var(--map-block)" />
        <path d="M-20 128L580 112" stroke="var(--map-road)" strokeWidth="20" />
        <path d="M-20 128L580 112" stroke="var(--map-route)" strokeWidth="2" />
        <path d="M164 -20L204 380" stroke="var(--map-road)" strokeWidth="16" />
        <path d="M338 -20L356 380" stroke="var(--map-road)" strokeWidth="14" />
        <path d="M-20 236L580 222" stroke="var(--map-road)" strokeWidth="12" />
        <path d="M-20 322L580 310" stroke="var(--map-road)" strokeWidth="10" />
        <path
          d={ROUTE}
          fill="none"
          stroke="var(--map-route)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={ROUTE}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="6"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          style={{
            strokeDashoffset: 100 - Math.min(100, Math.max(0, progress)),
            transition: 'stroke-dashoffset .7s cubic-bezier(.23,1,.32,1)',
          }}
        />
        <circle cx="82" cy="282" r="8" fill="var(--brand)" stroke="var(--mark-white)" strokeWidth="3" />
        <circle cx="468" cy="66" r="8" fill="var(--accent)" stroke="var(--mark-white)" strokeWidth="3" />
      </svg>
      <span className="map-tag map-tag--start">{startLabel}</span>
      <span className="map-tag map-tag--end">{endLabel}</span>
      {meta && <span className="map-meta">{meta}</span>}
      <span
        className="route-map__marker"
        style={
          {
            left: `${markerX}%`,
            top: `${markerY}%`,
          } as CSSProperties
        }
      >
        <Icon name="bike" size={16} />
      </span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Stepper                                                             */
/* ------------------------------------------------------------------ */

export function Stepper({
  steps,
  current,
}: {
  steps: readonly string[]
  current: number
}) {
  return (
    <ol className="stepper" aria-label="Order progress">
      {steps.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li
            key={step}
            className={`step${done ? ' is-done' : ''}${active ? ' is-current' : ''}`}
            aria-current={active ? 'step' : undefined}
          >
            <span className="step-dot" aria-hidden="true">
              {done ? <Icon name="check" size={13} strokeWidth={2.4} /> : index + 1}
            </span>
            <span className="step-label">{step}</span>
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* Site header                                                         */
/* ------------------------------------------------------------------ */

function useMobileMenu(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, close])
}

export function SiteHeader({
  area,
  onArea,
  cartCount,
  onHome,
  onSearch,
  onHow,
  onRx,
  onPortal,
  onCart,
}: {
  area: AreaId
  onArea: (area: AreaId) => void
  cartCount: number
  onHome: () => void
  onSearch: () => void
  onHow: () => void
  onRx: () => void
  onPortal: () => void
  onCart: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  useMobileMenu(menuOpen, () => setMenuOpen(false))

  const go = (action: () => void) => {
    setMenuOpen(false)
    action()
  }

  return (
    <>
      <header className="site-header">
        <div className="wrap header-inner">
          <button type="button" className="logo-btn" onClick={onHome} aria-label="MedSwift home">
            <Logo />
          </button>

          <nav className="main-nav" aria-label="Primary">
            <button type="button" className="nav-link" onClick={onSearch}>
              Browse medicines
            </button>
            <button type="button" className="nav-link" onClick={onHow}>
              How it works
            </button>
            <button type="button" className="nav-link" onClick={onPortal}>
              For pharmacies
            </button>
          </nav>

          <div className="header-actions">
            <div className="header-area">
              <AreaSelect area={area} onChange={onArea} />
            </div>
            <button type="button" className="btn btn-ghost btn-sm header-rx" onClick={onRx}>
              <Icon name="upload" size={16} />
              Upload Rx
            </button>
            <button
              type="button"
              className="cart-btn"
              onClick={onCart}
              aria-label={`Open basket, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
            >
              <Icon name="bag" size={20} />
              {cartCount > 0 && (
                <span key={cartCount} className="cart-badge">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" size={22} />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-menu-head">
            <Logo />
            <button
              type="button"
              className="icon-btn"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              autoFocus
            >
              <Icon name="x" size={22} />
            </button>
          </div>
          <nav className="mobile-menu-nav" aria-label="Mobile">
            <button type="button" onClick={() => go(onSearch)}>
              Browse medicines <Icon name="arrow-right" size={18} />
            </button>
            <button type="button" onClick={() => go(onHow)}>
              How it works <Icon name="arrow-right" size={18} />
            </button>
            <button type="button" onClick={() => go(onPortal)}>
              For pharmacies <Icon name="arrow-right" size={18} />
            </button>
            <button type="button" onClick={() => go(onRx)}>
              Upload prescription <Icon name="arrow-right" size={18} />
            </button>
          </nav>
          <div className="mobile-menu-foot">
            <span className="eyebrow">Delivering to</span>
            <AreaSelect area={area} onChange={onArea} />
            <p>Licensed pharmacies across Karachi. Sample data for the prototype.</p>
          </div>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Portal header                                                       */
/* ------------------------------------------------------------------ */

export function PortalHeader({
  role,
  userName,
  initials,
  notificationCount,
  onHome,
  onBell,
}: {
  role: 'Pharmacy' | 'Rider' | 'Admin'
  userName: string
  initials: string
  notificationCount: number
  onHome: () => void
  onBell: () => void
}) {
  return (
    <header className="portal-top">
      <div className="wrap portal-top-inner">
        <button type="button" className="logo-btn" onClick={onHome} aria-label="Back to storefront">
          <Logo />
        </button>
        <span className="role-chip">{role}</span>
        <span className="portal-user-name">{userName}</span>
        <div className="portal-actions">
          <button
            type="button"
            className="icon-btn portal-bell"
            aria-label={`Notifications, ${notificationCount} unread`}
            onClick={onBell}
          >
            <Icon name="bell" size={19} />
            {notificationCount > 0 && <span className="bell-dot" />}
          </button>
          <span className="portal-avatar" aria-hidden="true">
            {initials}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}>
            Storefront
          </button>
        </div>
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

export function Footer({
  onSearch,
  onRx,
  onHow,
  onPortal,
  onRider,
  onAdmin,
}: {
  onSearch: () => void
  onRx: () => void
  onHow: () => void
  onPortal: () => void
  onRider: () => void
  onAdmin: () => void
}) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo inverse />
            <p>
              Genuine medicine from licensed neighbourhood pharmacies, delivered
              to your door.
            </p>
            <span className="footer-note">Karachi pilot network</span>
          </div>
          <div className="footer-col">
            <h3>Shop</h3>
            <button type="button" onClick={onSearch}>Browse medicines</button>
            <button type="button" onClick={onRx}>Upload prescription</button>
            <button type="button" onClick={onHow}>How MedSwift works</button>
          </div>
          <div className="footer-col">
            <h3>Network</h3>
            <button type="button" onClick={onPortal}>Pharmacy portal</button>
            <button type="button" onClick={onRider}>Rider portal</button>
            <button type="button" onClick={onAdmin}>Admin console</button>
          </div>
          <div className="footer-col">
            <h3>Contact</h3>
            <a href="mailto:care@medswift.example">care@medswift.example</a>
            <span>Every day, 9:00 am – 11:00 pm</span>
            <span>Gulshan-e-Iqbal, Karachi</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 MedSwift Pvt Ltd. A pilot network in Karachi.</span>
          <span>OOAD prototype · Group 15 · Sample data</span>
        </div>
      </div>
    </footer>
  )
}

/* ------------------------------------------------------------------ */
/* Demo dock                                                           */
/* ------------------------------------------------------------------ */

const dockItems: { screen: Screen; label: string; icon: IconName }[] = [
  { screen: 'home', label: 'Customer', icon: 'bag' },
  { screen: 'pharmacy', label: 'Pharmacy', icon: 'store' },
  { screen: 'rider', label: 'Rider', icon: 'bike' },
  { screen: 'admin', label: 'Admin', icon: 'shield' },
  { screen: 'system', label: 'System', icon: 'sliders' },
]

export function DemoDock({
  screen,
  dark,
  onTheme,
  onNavigate,
}: {
  screen: Screen
  dark: boolean
  onTheme: () => void
  onNavigate: (screen: Screen) => void
}) {
  const active =
    screen === 'search' || screen === 'track' ? 'home' : screen
  return (
    <nav className="demo-dock" aria-label="Prototype view switcher">
      <span className="demo-label">Demo</span>
      {dockItems.map((item) => (
        <button
          key={item.screen}
          type="button"
          className={active === item.screen ? 'is-active' : ''}
          aria-current={active === item.screen ? 'page' : undefined}
          onClick={() => onNavigate(item.screen)}
        >
          <Icon name={item.icon} size={15} />
          <span>{item.label}</span>
        </button>
      ))}
      <button
        type="button"
        className="dock-theme"
        aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}
        aria-pressed={dark}
        onClick={onTheme}
      >
        <Icon name={dark ? 'sun' : 'moon'} size={15} />
      </button>
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* Prescription upload                                                 */
/* ------------------------------------------------------------------ */

export function RxModal({
  fileName,
  onFile,
  onClose,
}: {
  fileName: string | null
  onFile: (name: string) => void
  onClose: () => void
}) {
  return (
    <Modal
      title="Upload a prescription"
      description="A licensed pharmacist checks it against live stock before anything is dispensed."
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <label className="dropzone">
        <input
          type="file"
          className="sr-only"
          accept="image/*,.pdf"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) onFile(file.name)
          }}
        />
        <span className="dropzone-icon">
          <Icon name="upload" size={22} />
        </span>
        <strong>{fileName ?? 'Choose a photo or PDF'}</strong>
        <span className="dropzone-hint">
          {fileName ? 'File received — you can replace it any time.' : 'JPG, PNG or PDF · up to 10 MB'}
        </span>
        <span className="btn btn-ghost btn-sm">
          {fileName ? 'Replace file' : 'Browse files'}
        </span>
      </label>
      {fileName && (
        <div className="rx-received">
          <span className="rx-received-icon"><Icon name="check" size={15} /></span>
          <div>
            <strong>Prescription received</strong>
            <p>We will confirm the medicine and price in about 10 minutes.</p>
          </div>
        </div>
      )}
      <ul className="modal-points">
        <li><Icon name="shield" size={16} /> Reviewed by a registered pharmacist</li>
        <li><Icon name="store" size={16} /> Shared only with the fulfilling pharmacy</li>
        <li><Icon name="cash" size={16} /> Nothing is charged until you approve</li>
      </ul>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Cart drawer                                                         */
/* ------------------------------------------------------------------ */

export interface CartDetail {
  medicine: Medicine
  pharmacy: Pharmacy
  price: number
  qty: number
}

const paymentOptions: {
  id: PaymentMethod
  label: string
  hint: string
  icon: IconName
}[] = [
  { id: 'cod', label: 'Cash on delivery', hint: 'Pay the rider at your door', icon: 'cash' },
  { id: 'card', label: 'Debit / credit card', hint: 'Visa, Mastercard', icon: 'card' },
  { id: 'wallet', label: 'Mobile wallet', hint: 'JazzCash or Easypaisa', icon: 'wallet' },
]

export function CartDrawer({
  lines,
  area,
  rxFile,
  onArea,
  onClose,
  onQty,
  onRemove,
  onSearch,
  onRx,
  onPlace,
}: {
  lines: CartDetail[]
  area: AreaId
  rxFile: string | null
  onArea: (area: AreaId) => void
  onClose: () => void
  onQty: (medicineId: string, delta: number) => void
  onRemove: (medicineId: string) => void
  onSearch: () => void
  onRx: () => void
  onPlace: (payment: PaymentMethod) => void
}) {
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const pharmacy = lines[0]?.pharmacy
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0)
  const fee = subtotal >= freeDeliveryOver ? 0 : deliveryFee
  const total = subtotal + fee
  const requiresRx = lines.some((line) => line.medicine.rx)
  const canPlace = lines.length > 0 && (!requiresRx || Boolean(rxFile))

  return (
    <Modal
      title="Your basket"
      description={pharmacy ? `One pharmacy · ${pharmacy.name}` : 'Live stock near you'}
      onClose={onClose}
      side
      footer={
        lines.length > 0 ? (
          <div className="cart-footer">
            <div className="cart-total-row">
              <span>Total</span>
              <strong>{formatPKR(total)}</strong>
            </div>
            <span className="cart-fee-note">
              {fee === 0 ? 'Delivery is free on this order.' : `Includes ${formatPKR(fee)} delivery.`}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-block"
              disabled={!canPlace}
              onClick={() => onPlace(payment)}
            >
              Place order · {formatPKR(total)}
            </button>
            {!canPlace && (
              <span className="cart-blocked">Upload the prescription above to continue.</span>
            )}
          </div>
        ) : undefined
      }
    >
      {lines.length === 0 ? (
        <div className="cart-empty">
          <span className="cart-empty-icon"><Icon name="bag" size={26} /></span>
          <h3>Your basket is empty</h3>
          <p>Search a medicine to see which nearby pharmacies have it in stock.</p>
          <button type="button" className="btn btn-ink" onClick={onSearch}>
            Search medicine
          </button>
        </div>
      ) : (
        <div className="cart-content">
          <div className="cart-lines">
            {lines.map((line) => (
              <div className="cart-line" key={line.medicine.id}>
                <PackTile medicine={line.medicine} size="sm" />
                <div className="cart-line-info">
                  <strong>{line.medicine.name}</strong>
                  <span>{line.medicine.pack} · {formatPKR(line.price)}</span>
                  {line.medicine.rx && <Badge tone="rx">Rx</Badge>}
                </div>
                <div className="cart-line-side">
                  <div className="qty">
                    <button
                      type="button"
                      aria-label={`Remove one ${line.medicine.name}`}
                      onClick={() => onQty(line.medicine.id, -1)}
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <span aria-label={`Quantity ${line.qty}`}>{line.qty}</span>
                    <button
                      type="button"
                      aria-label={`Add one ${line.medicine.name}`}
                      onClick={() => onQty(line.medicine.id, 1)}
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="cart-remove"
                    onClick={() => onRemove(line.medicine.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          {requiresRx && (
            <div className={`rx-required${rxFile ? ' is-done' : ''}`}>
              <span className="rx-required-icon">
                <Icon name={rxFile ? 'check' : 'upload'} size={17} />
              </span>
              <div>
                <strong>{rxFile ? 'Prescription attached' : 'Prescription needed'}</strong>
                <p>
                  {rxFile
                    ? rxFile
                    : 'One or more medicines require a valid prescription.'}
                </p>
              </div>
              {!rxFile && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onRx}>
                  Upload
                </button>
              )}
            </div>
          )}

          <div className="cart-section">
            <h3>Delivery address</h3>
            <div className="cart-address">
              <Icon name="pin" size={17} />
              <div>
                <strong>{AREAS.find((item) => item.id === area)?.label}</strong>
                <span>Rider will call when nearby · demo address</span>
              </div>
              <AreaSelect area={area} onChange={onArea} />
            </div>
          </div>

          <div className="cart-section">
            <h3>Payment</h3>
            <div className="pay-options">
              {paymentOptions.map((option) => (
                <label
                  key={option.id}
                  className={`pay-option${payment === option.id ? ' is-active' : ''}`}
                >
                  <input
                    type="radio"
                    name="payment"
                    value={option.id}
                    checked={payment === option.id}
                    onChange={() => setPayment(option.id)}
                  />
                  <Icon name={option.icon} size={19} />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>
                  <span className="pay-radio" aria-hidden="true" />
                </label>
              ))}
            </div>
            {payment !== 'cod' && (
              <p className="pay-note">Demo checkout — no payment is taken.</p>
            )}
          </div>

          <div className="cart-summary">
            <div><span>Items</span><span>{formatPKR(subtotal)}</span></div>
            <div><span>Delivery</span><span>{fee === 0 ? 'Free' : formatPKR(fee)}</span></div>
            <div className="cart-summary-total"><span>Total</span><strong>{formatPKR(total)}</strong></div>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

export function Verified({ children = 'Licensed' }: { children?: ReactNode }) {
  return (
    <span className="verified">
      <Icon name="verified" size={14} />
      {children}
    </span>
  )
}

export function Eta({ km }: { km: number }) {
  return <span className="eta">{etaRange(km)}</span>
}

export function PaymentLabel({ payment }: { payment: PaymentMethod }) {
  return <>{PAYMENT_LABEL[payment]}</>
}
