'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  AREAS,
  MEDICINES,
  PAYMENT_LABEL,
  etaRange,
  formatPKR,
  freeDeliveryOver,
} from './data'
import type {
  AreaId,
  Medicine,
  PaymentMethod,
} from './data'
import { Icon, Logo } from './icons'
import type { IconName } from './icons'
import { AddressPicker } from './components/AddressPicker'
import type { PickedAddress } from './components/AddressPicker'
import { useCart } from '../app/providers'

/* ------------------------------------------------------------------ */
/* Theme store (Light Mode default, header/account toggle)             */
/* ------------------------------------------------------------------ */

function subscribeTheme(callback: () => void) {
  window.addEventListener('medswift-theme-change', callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener('medswift-theme-change', callback)
    window.removeEventListener('storage', callback)
  }
}

function getThemeSnapshot() {
  return document.documentElement.dataset.theme === 'dark'
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false)
  const toggle = useCallback(() => {
    const next = !getThemeSnapshot()
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    try {
      window.localStorage.setItem('medswift-theme', next ? 'dark' : 'light')
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event('medswift-theme-change'))
  }, [])
  return { dark, toggle }
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { dark, toggle } = useTheme()
  return (
    <button
      type="button"
      className={compact ? 'icon-btn theme-icon-btn' : 'menu-item-btn'}
      onClick={toggle}
      aria-pressed={dark}
      aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={17} />
      {!compact && <span>{dark ? 'Switch to Light mode' : 'Switch to Dark mode'}</span>}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Small primitives                                                    */
/* ------------------------------------------------------------------ */

export function AreaSelect({
  area,
  onChange,
  prefix,
}: {
  area: AreaId
  onChange: (area: AreaId) => void
  prefix?: string
}) {
  return (
    <label className="area-select">
      <Icon name="pin" size={14} />
      {prefix ? <span className="area-prefix">{prefix}</span> : <span className="sr-only">Delivery area</span>}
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
  medicine: Pick<Medicine, 'name' | 'brand' | 'strength' | 'form' | 'tone'>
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

  useEffect(() => {
    closeHandler.current = onClose
  }, [onClose])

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
/* Sticky Storefront Header with Live Autocomplete                     */
/* ------------------------------------------------------------------ */

interface SuggestItem {
  id: string
  name: string
  brand: string
  strength: string
  form: string
}

interface NotificationItem {
  id: number
  title: string
  body: string
  read: boolean
  createdAt: string
}

export function SiteHeader({
  area,
  onArea,
  cartCount,
  onHome,
  onSearch,
  onRx,
  onCart,
  onAccount,
  initialQuery = '',
}: {
  area?: AreaId
  onArea?: (area: AreaId) => void
  cartCount?: number
  onHome?: () => void
  onSearch?: () => void
  onHow?: () => void
  onRx?: () => void
  onPortal?: () => void
  onCart?: () => void
  onAccount?: () => void
  initialQuery?: string
}) {
  const router = useRouter()
  const cart = useCart()
  const activeArea = area ?? cart.area
  const handleArea = onArea ?? cart.setArea
  const activeCount = cartCount ?? cart.count
  const handleCart = onCart ?? cart.openCart

  const [query, setQuery] = useState(initialQuery)
  const [suggestions, setSuggestions] = useState<SuggestItem[]>([])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [notifOpen, setNotifOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationDraft, setLocationDraft] = useState<PickedAddress>({
    addressLine: '',
    area: 'gulshan',
    lat: null,
    lng: null,
  })
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [userEmail, setUserEmail] = useState<string | null>(null)

  const searchWrapRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const listboxId = useId()

  useEffect(() => {
    let active = true
    fetch('/api/auth/session')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user?.email) setUserEmail(String(data.user.email))
      })
      .catch(() => {})

    fetch('/api/notifications')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
          setUnreadCount(Number(data.unreadCount ?? 0))
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setSuggestions([])
      setActiveIndex(-1)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/medicines/suggest?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        })
        if (!res.ok) return
        const data = await res.json()
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
        setActiveIndex(-1)
      } catch {
        /* aborted or offline */
      }
    }, 180)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query])

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSuggestOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false)
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  const submitSearch = (q: string) => {
    setSuggestOpen(false)
    const trimmed = q.trim()
    const params = new URLSearchParams()
    if (trimmed) params.set('q', trimmed)
    params.set('area', activeArea)
    router.push(`/browse?${params.toString()}`)
    onSearch?.()
  }

  const pickSuggestion = (id: string) => {
    setSuggestOpen(false)
    router.push(`/medicine/${id}`)
  }

  const openNotifications = () => {
    const next = !notifOpen
    setNotifOpen(next)
    setAccountOpen(false)
    if (next && unreadCount > 0) {
      setUnreadCount(0)
      fetch('/api/notifications', { method: 'POST' }).catch(() => {})
    }
  }

  const openLocation = () => {
    const current = cart.deliveryAddress
    setLocationDraft({
      addressLine: current?.addressLine ?? '',
      area: current?.area ?? activeArea,
      lat: current?.lat ?? null,
      lng: current?.lng ?? null,
    })
    setLocationOpen(true)
  }

  const saveLocation = () => {
    handleArea(locationDraft.area)
    cart.setDeliveryAddress({
      ...locationDraft,
      recipientName: cart.deliveryAddress?.recipientName,
      phone: cart.deliveryAddress?.phone,
    })
    setLocationOpen(false)
  }

  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <div className="header-left">
          <Link
            href="/"
            className="logo-btn"
            aria-label="MedSwift home"
            onClick={(e) => {
              if (onHome) {
                e.preventDefault()
                onHome()
              }
            }}
          >
            <Logo />
          </Link>
          <div className="header-area">
            <button
              type="button"
              className="area-select"
              aria-haspopup="dialog"
              aria-expanded={locationOpen}
              aria-label={`Change delivery location, currently ${AREAS.find((a) => a.id === activeArea)?.short ?? 'Karachi'}`}
              style={{ cursor: 'pointer', paddingRight: 26 }}
              onClick={openLocation}
            >
              <Icon name="pin" size={14} />
              <span className="area-prefix">Delivering to:</span>
              <span
                style={{
                  fontSize: '0.7813rem',
                  fontWeight: 600,
                  letterSpacing: '-0.01em',
                  maxWidth: 136,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {AREAS.find((a) => a.id === activeArea)?.short ?? 'Karachi'}
              </span>
              <Icon name="chevron-down" size={13} className="area-chevron" />
            </button>
          </div>
        </div>

        <div className="header-search-wrap" ref={searchWrapRef}>
          <form
            className="header-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              if (activeIndex >= 0 && suggestions[activeIndex]) {
                pickSuggestion(suggestions[activeIndex].id)
              } else {
                submitSearch(query)
              }
            }}
          >
            <Icon name="search" size={17} className="header-search-icon" />
            <label className="sr-only" htmlFor="header-medicine-search">
              Search medicines, brands, or salts
            </label>
            <input
              id="header-medicine-search"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestOpen && query.trim().length >= 2}
              aria-controls={listboxId}
              placeholder="Search medicines, brands, or salts..."
              value={query}
              autoComplete="off"
              onFocus={() => setSuggestOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value)
                setSuggestOpen(true)
              }}
              onKeyDown={(event) => {
                if (!suggestOpen || suggestions.length === 0) return
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setActiveIndex((prev) => (prev + 1) % suggestions.length)
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
                } else if (event.key === 'Escape') {
                  setSuggestOpen(false)
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('')
                  setSuggestions([])
                }}
              >
                <Icon name="x" size={14} />
              </button>
            )}
          </form>

          {suggestOpen && query.trim().length >= 2 && (
            <div className="suggest-dropdown" id={listboxId} role="listbox" aria-label="Medicine suggestions">
              {suggestions.length === 0 ? (
                <button
                  type="button"
                  className="suggest-footer"
                  onClick={() => submitSearch(query)}
                >
                  <span>Search live stock for &ldquo;{query.trim()}&rdquo;</span>
                  <Icon name="arrow-right" size={14} />
                </button>
              ) : (
                <>
                  {suggestions.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={idx === activeIndex}
                      className={`suggest-item${idx === activeIndex ? ' is-active' : ''}`}
                      onClick={() => pickSuggestion(item.id)}
                    >
                      <span className="suggest-main">
                        <strong>{item.name}</strong>
                        <span>{item.brand} · {item.strength} · {item.form}</span>
                      </span>
                      <Icon name="arrow-right" size={14} />
                    </button>
                  ))}
                  <button
                    type="button"
                    className="suggest-footer"
                    onClick={() => submitSearch(query)}
                  >
                    <span>View all offers for &ldquo;{query.trim()}&rdquo;</span>
                    <Icon name="arrow-right" size={14} />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="header-actions">
          <Link
            href="/rx"
            className="btn btn-ghost btn-sm header-rx"
            onClick={(e) => {
              if (onRx) {
                e.preventDefault()
                onRx()
              }
            }}
          >
            <Icon name="upload" size={16} />
            <span>Upload Rx</span>
          </Link>

          <div className="header-popover-wrap" ref={notifRef}>
            <button
              type="button"
              className="icon-btn header-bell"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={notifOpen}
              onClick={openNotifications}
            >
              <Icon name="bell" size={19} />
              {unreadCount > 0 && <span className="bell-dot" />}
            </button>
            {notifOpen && (
              <div className="header-popover" role="region" aria-label="Notifications">
                <div className="popover-head">
                  <strong>Notifications</strong>
                </div>
                {notifications.length === 0 ? (
                  <p className="popover-empty">
                    {userEmail ? 'You are all caught up.' : 'Sign in to see order and prescription alerts.'}
                  </p>
                ) : (
                  <ul className="popover-list">
                    {notifications.map((n) => (
                      <li key={n.id} className="popover-notif">
                        <strong>{n.title}</strong>
                        <span>{n.body}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="header-popover-wrap" ref={accountRef}>
            <button
              type="button"
              className="btn btn-ghost btn-sm header-account-btn"
              aria-expanded={accountOpen}
              onClick={() => {
                setAccountOpen((v) => !v)
                setNotifOpen(false)
              }}
            >
              <Icon name="user" size={16} />
              <span>{userEmail ? 'Account' : 'Sign in'}</span>
              <Icon name="chevron-down" size={13} />
            </button>
            {accountOpen && (
              <div className="header-popover header-popover--account" role="menu">
                {userEmail ? (
                  <>
                    <div className="popover-user">{userEmail}</div>
                    <Link
                      href="/account"
                      className="menu-item-btn"
                      role="menuitem"
                      onClick={() => {
                        setAccountOpen(false)
                        onAccount?.()
                      }}
                    >
                      <Icon name="package" size={16} />
                      <span>My orders &amp; Rx</span>
                    </Link>
                  </>
                ) : (
                  <Link
                    href="/sign-in"
                    className="menu-item-btn"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                  >
                    <Icon name="user" size={16} />
                    <span>Sign in / Register</span>
                  </Link>
                )}
                <Link
                  href="/track"
                  className="menu-item-btn"
                  role="menuitem"
                  onClick={() => setAccountOpen(false)}
                >
                  <Icon name="route" size={16} />
                  <span>Track order</span>
                </Link>
                <div className="popover-divider" />
                <ThemeToggle />
                {userEmail && (
                  <>
                    <div className="popover-divider" />
                    <Link
                      href="/api/auth/signout"
                      className="menu-item-btn"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Icon name="power" size={16} />
                      <span>Sign out</span>
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="cart-btn"
            onClick={handleCart}
            aria-label={`Open basket, ${activeCount} ${activeCount === 1 ? 'item' : 'items'}`}
          >
            <Icon name="bag" size={20} />
            {activeCount > 0 && (
              <span key={activeCount} className="cart-badge">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {locationOpen && (
        <Modal
          title="Delivery location"
          description="Pin your address on the map or enter it manually."
          onClose={() => setLocationOpen(false)}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setLocationOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={saveLocation}>
                Save location
              </button>
            </div>
          }
        >
          <AddressPicker value={locationDraft} onChange={setLocationDraft} />
        </Modal>
      )}
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Mobile bottom navigation                                            */
/* ------------------------------------------------------------------ */

export function MobileBottomNav() {
  const pathname = usePathname()
  const tabs: { href: string; label: string; icon: IconName }[] = [
    { href: '/', label: 'Home', icon: 'home' },
    { href: '/browse', label: 'Browse', icon: 'search' },
    { href: '/rx', label: 'Upload Rx', icon: 'upload' },
    { href: '/account', label: 'Account', icon: 'user' },
  ]

  return (
    <nav className="mobile-bottom-nav" aria-label="Customer navigation">
      {tabs.map((tab) => {
        const active =
          tab.href === '/'
            ? pathname === '/'
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`mobile-nav-tab${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon name={tab.icon} size={20} />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </nav>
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
  onHome?: () => void
  onBell?: () => void
}) {
  return (
    <header className="portal-top">
      <div className="wrap portal-top-inner">
        <div className="portal-brand">
          <Logo />
          <span className="role-chip">{role}</span>
          <span className="portal-user-name">{userName}</span>
        </div>
        <div className="portal-actions">
          {onBell && (
            <button
              type="button"
              className="icon-btn portal-bell"
              aria-label={`Notifications, ${notificationCount} unread`}
              onClick={onBell}
            >
              <Icon name="bell" size={19} />
              {notificationCount > 0 && <span className="bell-dot" />}
            </button>
          )}
          <ThemeToggle compact />
          <span className="portal-avatar" aria-hidden="true">
            {initials}
          </span>
          {onHome ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}>
              Sign out
            </button>
          ) : (
            <Link href="/api/auth/signout" className="btn btn-ghost btn-sm">
              Sign out
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Customer Footer (no portal or #how marketing clutter)               */
/* ------------------------------------------------------------------ */

export function Footer({
  onSearch,
  onRx,
}: {
  onSearch?: () => void
  onRx?: () => void
  onHow?: () => void
  onPortal?: () => void
  onRider?: () => void
  onAdmin?: () => void
}) {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid footer-grid--customer">
          <div className="footer-brand">
            <Logo inverse />
            <p>
              Genuine medicine from licensed neighbourhood pharmacies, delivered
              to your door across Karachi.
            </p>
            <span className="footer-note">Verified pharmacy network</span>
          </div>
          <div className="footer-col">
            <h3>Shop</h3>
            {onSearch ? (
              <button type="button" onClick={onSearch}>Browse medicines</button>
            ) : (
              <Link href="/browse">Browse medicines</Link>
            )}
            {onRx ? (
              <button type="button" onClick={onRx}>Upload prescription</button>
            ) : (
              <Link href="/rx">Upload prescription</Link>
            )}
            <Link href="/track">Track an order</Link>
            <Link href="/account">My account</Link>
          </div>
          <div className="footer-col">
            <h3>Contact</h3>
            <a href="mailto:support@medswift.pk">support@medswift.pk</a>
            <span>Every day, 9:00 am – 11:00 pm</span>
            <span>Gulshan-e-Iqbal, Karachi</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 MedSwift Pvt Ltd.</span>
          <span>Karachi pharmacy delivery network</span>
        </div>
      </div>
    </footer>
  )
}

/* ------------------------------------------------------------------ */
/* Global Slide-Over Cart Drawer (Online Payment Checkout Prep)        */
/* ------------------------------------------------------------------ */

export function StorefrontCartDrawer() {
  const router = useRouter()
  const cart = useCart()
  const [promoInput, setPromoInput] = useState('')
  const [step, setStep] = useState<'basket' | 'checkout'>('basket')
  const [onlineMethod, setOnlineMethod] = useState<'card' | 'wallet'>('card')

  if (!cart.cartOpen) return null

  const requiresRx = cart.items.some((item) => item.rx)

  const close = () => {
    setStep('basket')
    cart.closeCart()
  }

  const handlePromoSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const ok = await cart.applyPromo(promoInput)
    if (ok) setPromoInput('')
  }

  return (
    <Modal
      title={step === 'basket' ? 'Your basket' : 'Online Payment Checkout'}
      description={
        cart.pharmacyName
          ? `One pharmacy · ${cart.pharmacyName}`
          : 'Live stock from verified pharmacies near you'
      }
      onClose={close}
      side
      footer={
        cart.items.length > 0 ? (
          <div className="cart-footer">
            <div className="cart-total-row">
              <span>Total</span>
              <strong className="tabular-nums">{formatPKR(cart.total)}</strong>
            </div>
            <span className="cart-fee-note">
              {cart.fee === 0
                ? 'Delivery is free on this order.'
                : `Includes ${formatPKR(cart.fee)} delivery (free over ${formatPKR(freeDeliveryOver)}).`}
            </span>
            {step === 'basket' ? (
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => setStep('checkout')}
              >
                Proceed to Checkout
                <Icon name="arrow-right" size={16} />
              </button>
            ) : (
              <div className="cart-checkout-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setStep('basket')}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    close()
                    router.push(`/checkout?method=${onlineMethod}`)
                  }}
                >
                  Continue to Online Payment
                  <Icon name="arrow-right" size={16} />
                </button>
              </div>
            )}
          </div>
        ) : undefined
      }
    >
      {cart.items.length === 0 ? (
        <div className="cart-empty">
          <span className="cart-empty-icon">
            <Icon name="bag" size={26} />
          </span>
          <h3>Your basket is empty</h3>
          <p>Search a medicine to see which nearby verified pharmacies have it in stock.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              close()
              router.push('/browse')
            }}
          >
            Browse medicines
          </button>
        </div>
      ) : step === 'basket' ? (
        <div className="cart-content">
          <div className="cart-lines">
            {cart.items.map((item) => {
              const medMeta = MEDICINES.find((m) => m.id === item.medicineId)
              return (
                <div className="cart-line" key={item.medicineId}>
                  <PackTile
                    medicine={{
                      name: item.name,
                      brand: item.brand ?? medMeta?.brand ?? 'Rx',
                      strength: item.strength ?? medMeta?.strength ?? '',
                      form: item.form ?? medMeta?.form ?? 'Tablet',
                      tone: item.tone ?? medMeta?.tone ?? 'blue',
                    }}
                    size="sm"
                  />
                  <div className="cart-line-info">
                    <strong>{item.name}</strong>
                    <span className="tabular-nums">
                      {item.pack ?? medMeta?.pack ?? 'Pack'} · {formatPKR(item.price)}
                    </span>
                    {item.rx && <Badge tone="rx">Rx Required</Badge>}
                  </div>
                  <div className="cart-line-side">
                    <div className="qty">
                      <button
                        type="button"
                        aria-label={`Remove one ${item.name}`}
                        onClick={() => cart.updateQty(item.medicineId, item.qty - 1)}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <span className="tabular-nums" aria-label={`Quantity ${item.qty}`}>
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Add one ${item.name}`}
                        disabled={item.qty >= item.maxQty}
                        onClick={() => cart.updateQty(item.medicineId, item.qty + 1)}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="cart-remove"
                      onClick={() => cart.remove(item.medicineId)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {requiresRx && (
            <div className="rx-required">
              <span className="rx-required-icon">
                <Icon name="upload" size={17} />
              </span>
              <div>
                <strong>Prescription required</strong>
                <p>Upload your prescription so a pharmacist can verify before dispensing.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  close()
                  router.push('/rx')
                }}
              >
                Upload Rx
              </button>
            </div>
          )}

          <div className="cart-section">
            <h3>Promo code</h3>
            {cart.promoCode ? (
              <div className="promo-applied">
                <span>
                  <Badge tone="ok">{cart.promoCode}</Badge>
                  <span className="tabular-nums"> -{formatPKR(cart.discount)}</span>
                </span>
                <button type="button" className="cart-remove" onClick={cart.clearPromo}>
                  Remove
                </button>
              </div>
            ) : (
              <form className="promo-form" onSubmit={handlePromoSubmit}>
                <label className="sr-only" htmlFor="drawer-promo-code">
                  Promo code
                </label>
                <input
                  id="drawer-promo-code"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Enter promo code"
                />
                <button
                  type="submit"
                  className="btn btn-ghost btn-sm"
                  disabled={cart.promoLoading}
                >
                  {cart.promoLoading ? 'Checking…' : 'Apply'}
                </button>
              </form>
            )}
            {cart.promoError && (
              <p className="promo-error" role="alert">
                {cart.promoError}
              </p>
            )}
          </div>

          <div className="cart-section">
            <h3>Delivery area</h3>
            <div className="cart-address">
              <Icon name="pin" size={17} />
              <div>
                <strong>{AREAS.find((item) => item.id === cart.area)?.label}</strong>
                <span>Selected storefront delivery zone</span>
              </div>
              <AreaSelect area={cart.area} onChange={cart.setArea} />
            </div>
          </div>

          <div className="cart-summary">
            <div>
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPKR(cart.subtotal)}</span>
            </div>
            <div>
              <span>Delivery</span>
              <span className="tabular-nums">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span>
            </div>
            {cart.discount > 0 && (
              <div>
                <span>Promo ({cart.promoCode})</span>
                <span className="tabular-nums">-{formatPKR(cart.discount)}</span>
              </div>
            )}
            <div className="cart-summary-total">
              <span>Total</span>
              <strong className="tabular-nums">{formatPKR(cart.total)}</strong>
            </div>
          </div>
        </div>
      ) : (
        <div className="cart-content">
          <div className="cart-section">
            <h3>Payment method</h3>
            <p className="pay-note" style={{ marginTop: 0, marginBottom: 10 }}>
              Cash on Delivery is disabled. Prepare your order for Online Payment.
            </p>
            <div className="pay-options">
              <label className={`pay-option${onlineMethod === 'card' ? ' is-active' : ''}`}>
                <input
                  type="radio"
                  name="online-payment"
                  value="card"
                  checked={onlineMethod === 'card'}
                  onChange={() => setOnlineMethod('card')}
                />
                <Icon name="card" size={19} />
                <span>
                  <strong>Debit / Credit Card</strong>
                  <small>Visa, Mastercard — Online Payment</small>
                </span>
                <span className="pay-radio" aria-hidden="true" />
              </label>
              <label className={`pay-option${onlineMethod === 'wallet' ? ' is-active' : ''}`}>
                <input
                  type="radio"
                  name="online-payment"
                  value="wallet"
                  checked={onlineMethod === 'wallet'}
                  onChange={() => setOnlineMethod('wallet')}
                />
                <Icon name="wallet" size={19} />
                <span>
                  <strong>Mobile Wallet</strong>
                  <small>JazzCash or Easypaisa — Online Payment</small>
                </span>
                <span className="pay-radio" aria-hidden="true" />
              </label>
            </div>
          </div>

          <div className="cart-summary">
            <div>
              <span>Pharmacy</span>
              <strong>{cart.pharmacyName}</strong>
            </div>
            <div>
              <span>Delivering to</span>
              <span>{AREAS.find((a) => a.id === cart.area)?.short}</span>
            </div>
            <div>
              <span>Items ({cart.count})</span>
              <span className="tabular-nums">{formatPKR(cart.subtotal)}</span>
            </div>
            <div>
              <span>Delivery</span>
              <span className="tabular-nums">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span>
            </div>
            {cart.discount > 0 && (
              <div>
                <span>Promo ({cart.promoCode})</span>
                <span className="tabular-nums">-{formatPKR(cart.discount)}</span>
              </div>
            )}
            <div className="cart-summary-total">
              <span>Total due online</span>
              <strong className="tabular-nums">{formatPKR(cart.total)}</strong>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Storefront Shell                                                    */
/* ------------------------------------------------------------------ */

export function StorefrontShell({
  children,
  initialQuery,
}: {
  children: ReactNode
  initialQuery?: string
}) {
  return (
    <div className="app app--storefront">
      <SiteHeader initialQuery={initialQuery} />
      <main className="page">{children}</main>
      <Footer />
      <MobileBottomNav />
      <StorefrontCartDrawer />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

export function Verified({ children = 'Verified' }: { children?: ReactNode }) {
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
