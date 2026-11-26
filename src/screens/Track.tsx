import {
  AREAS,
  ORDER_STATES,
  PAYMENT_LABEL,
  formatPKR,
  pharmacyDistance,
} from '../data'
import type { Order } from '../data'
import {
  Badge,
  PackTile,
  RouteMap,
  Stars,
  Stepper,
  Verified,
} from '../components'
import { Icon } from '../icons'

const headlines = [
  'Order placed. Finding your pharmacy.',
  'Matching you with the closest pharmacy.',
  'The pharmacy is preparing your order.',
  'Ready for the rider to collect.',
  'Your rider is on the way.',
  'Delivered. Get well soon.',
]

const sublines = [
  'We are checking live stock at open pharmacies near you.',
  'The nearest store with your medicine has been asked to accept.',
  'A pharmacist is checking and packing your medicines.',
  'The rider has been assigned and is heading to the store.',
  'Follow the rider on the map — they will call when nearby.',
  'Your order reached your door. Thank you for using MedSwift.',
]

function etaText(status: number, km: number) {
  if (status >= 5) return 'Delivered'
  if (status === 4) return '8 min'
  const base = Math.round(12 + km * 4)
  if (status <= 1) return `${base + 8}–${base + 14} min`
  if (status === 2) return `${base + 4}–${base + 10} min`
  return `${base}–${base + 6} min`
}

export function Track({
  order,
  onHome,
  onSearch,
  onAdvance,
  onToast,
}: {
  order: Order | null
  onHome: () => void
  onSearch: () => void
  onAdvance: () => void
  onToast: (message: string) => void
}) {
  if (!order) {
    return (
      <section className="track-page">
        <div className="wrap">
          <div className="empty-state empty-state--page">
            <span className="empty-icon"><Icon name="package" size={26} /></span>
            <h1>No active order yet</h1>
            <p>Browse live stock nearby, add a medicine, and your tracking page will appear here.</p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={onSearch}>
                Browse medicines
              </button>
              <button type="button" className="btn btn-ghost" onClick={onHome}>
                Back to storefront
              </button>
            </div>
          </div>
        </div>
      </section>
    )
  }

  const status = order.status
  const km = pharmacyDistance(order.pharmacy, order.area)
  const progress = [8, 20, 35, 55, 78, 100][status] ?? 8
  const areaLabel = AREAS.find((item) => item.id === order.area)?.label ?? ''
  const delivered = status >= 5
  const riderActive = status >= 4
  const riderAssigned = status >= 3

  return (
    <section className="track-page">
      <div className="wrap">
        <button type="button" className="back-link" onClick={onHome}>
          <Icon name="arrow-left" size={16} />
          Back to storefront
        </button>

        <div className="track-head">
          <div>
            <span className="eyebrow">Order {order.id}</span>
            <h1 className="display">{headlines[status]}</h1>
            <p className="section-lead">{sublines[status]}</p>
          </div>
          <div className="track-head-side">
            <Badge tone={delivered ? 'ok' : 'brand'}>
              {ORDER_STATES[status]}
            </Badge>
            <span className="track-eta">
              <Icon name="clock" size={16} />
              {etaText(status, km)}
            </span>
          </div>
        </div>

        <div className="track-stepper-wrap">
          <Stepper steps={ORDER_STATES} current={status} />
        </div>

        <div className="track-grid">
          <div className="track-main">
            <div className="map-card">
              <RouteMap
                progress={progress}
                meta={`${km.toFixed(1)} km · ${etaText(status, km)}`}
                startLabel={order.pharmacy.name}
                endLabel="Your address"
              />
              <div className="map-card-foot">
                <div className="map-card-who">
                  {riderAssigned ? (
                    <>
                      <span className="avatar avatar--brand">HR</span>
                      <div>
                        <strong>Hamza R.</strong>
                        <span>
                          {riderActive
                            ? 'Rider · 4.9 rating · 214 deliveries'
                            : 'Rider assigned · collecting your order'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="avatar avatar--brand">{order.pharmacy.monogram}</span>
                      <div>
                        <strong>{order.pharmacy.name}</strong>
                        <span>{order.pharmacy.address} · {order.pharmacy.hours}</span>
                      </div>
                    </>
                  )}
                </div>
                <div className="map-card-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      onToast(
                        riderActive
                          ? 'Message sent to your rider (demo).'
                          : 'The pharmacy will be notified (demo).',
                      )
                    }
                  >
                    <Icon name="message" size={16} />
                    Message
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onToast('Support is available 9:00 am – 11:00 pm (demo).')}
                  >
                    Help
                  </button>
                </div>
              </div>
            </div>

            {delivered ? (
              <div className="delivered-card">
                <span className="success-mark" aria-hidden="true">
                  <svg viewBox="0 0 48 48">
                    <circle cx="24" cy="24" r="21" />
                    <path d="M14 24l7 7 14-14" />
                  </svg>
                </span>
                <div>
                  <h2>Delivered to your door</h2>
                  <p>
                    Paid with {PAYMENT_LABEL[order.payment].toLowerCase()}. Your
                    medicines are with you — hope you feel better soon.
                  </p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onSearch}>
                  Order again
                </button>
              </div>
            ) : (
              <div className="demo-control">
                <div>
                  <span className="demo-control-label">Prototype state control</span>
                  <p>
                    Advance the order through the state machine to preview the
                    remaining tracking states.
                  </p>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onAdvance}>
                  <Icon name="refresh" size={15} />
                  Advance status
                </button>
              </div>
            )}
          </div>

          <aside className="track-side">
            <div className="summary-card">
              <div className="summary-head">
                <h2>Order summary</h2>
                <span className="mono-id">{order.id}</span>
              </div>
              <div className="summary-pharmacy">
                <span className="pharmacy-monogram">{order.pharmacy.monogram}</span>
                <div>
                  <strong>{order.pharmacy.name}</strong>
                  <Verified />
                </div>
              </div>
              <div className="summary-lines">
                {order.lines.map((line) => (
                  <div className="summary-line" key={line.medicine.id}>
                    <PackTile medicine={line.medicine} size="sm" />
                    <div>
                      <strong>{line.medicine.name}</strong>
                      <span>Qty {line.qty} · {formatPKR(line.price)}</span>
                    </div>
                    <span>{formatPKR(line.price * line.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="summary-totals">
                <div><span>Items</span><span>{formatPKR(order.subtotal)}</span></div>
                <div><span>Delivery</span><span>{order.fee === 0 ? 'Free' : formatPKR(order.fee)}</span></div>
                <div className="summary-total"><span>Total</span><strong>{formatPKR(order.total)}</strong></div>
              </div>
              <div className="summary-address">
                <span className="summary-address-icon"><Icon name="pin" size={16} /></span>
                <div>
                  <strong>{areaLabel}</strong>
                  <span>Payment · {PAYMENT_LABEL[order.payment]}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                onClick={() => onToast('Your receipt has been emailed (demo).')}
              >
                <Icon name="file" size={16} />
                View receipt
              </button>
            </div>

            {riderActive && !delivered && (
              <div className="rider-card">
                <div className="rider-card-head">
                  <span className="avatar avatar--brand">HR</span>
                  <div>
                    <strong>Hamza R.</strong>
                    <Stars rating={4.9} />
                  </div>
                  <Badge tone="ok">On the way</Badge>
                </div>
                <p>
                  Your rider is carrying{' '}
                  {order.lines.reduce((sum, line) => sum + line.qty, 0)}{' '}
                  {order.lines.reduce((sum, line) => sum + line.qty, 0) === 1
                    ? 'item'
                    : 'items'}
                  .{order.payment === 'cod' && ` Cash to collect: ${formatPKR(order.total)}.`}
                </p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => onToast('Rider contact opens in the mobile app (demo).')}
                >
                  Contact rider
                  <Icon name="arrow-right" size={14} />
                </button>
              </div>
            )}

            <p className="track-note">
              <Icon name="shield" size={16} />
              Every medicine is dispensed by a licensed pharmacy and checked by a pharmacist.
            </p>
          </aside>
        </div>
      </div>
    </section>
  )
}
