'use client'

import { useEffect, useState, useTransition } from 'react'
import { ORDER_STATES, formatPKR } from '../../src/data'
import { MAX_RIDER_CASH_IN_HAND } from '../../src/pricing'
import { Badge, PortalHeader } from '../../src/components'
import { Icon } from '../../src/icons'
import { acceptRiderJob, advanceRiderJob, listReadyOrdersAction } from './actions'

type Order = {
  id: number
  orderNumber: string
  status: number
  area?: string
  total?: number
  pharmacy: { name: string; address?: string } | null
  deliveryAddress?: { addressLine?: string } | null
}

function openDirections(destination: string) {
  window.open(
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
    '_blank',
    'noopener,noreferrer',
  )
}

export function RiderView({
  initialOrders,
  email,
  initialOnline,
  initialCashInHand,
}: {
  initialOrders: Order[]
  email: string
  initialOnline: boolean
  initialCashInHand: number
}) {
  const [online, setOnline] = useState(initialOnline)
  const [cashInHand, setCashInHand] = useState(initialCashInHand)
  const [orders, setOrders] = useState(initialOrders)
  const [sealChecked, setSealChecked] = useState<Record<number, boolean>>({})
  const [otp, setOtp] = useState<Record<number, string>>({})
  const [errors, setErrors] = useState<Record<number, string>>({})
  const [pending, startTransition] = useTransition()

  const setJobError = (id: number, message: string | null) =>
    setErrors((current) => {
      if (!message) {
        const rest = { ...current }
        delete rest[id]
        return rest
      }
      return { ...current, [id]: message }
    })

  const toggleOnline = async () => {
    const next = !online
    setOnline(next)
    try {
      await fetch('/api/rider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'online', online: next }),
      })
    } catch {
      setOnline(!next)
    }
  }

  // While online with an active delivery, stream GPS to the server every ~7s.
  const hasActiveDelivery = orders.some((order) => order.status === 4)
  useEffect(() => {
    if (!online || !hasActiveDelivery) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    let lastSent = 0
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now()
        if (now - lastSent < 7000) return
        lastSent = now
        fetch('/api/rider/location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: position.coords.latitude, lng: position.coords.longitude }),
        }).catch(() => {})
      },
      undefined,
      { enableHighAccuracy: true, maximumAge: 5000 },
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [online, hasActiveDelivery])

  const refresh = () =>
    startTransition(async () => {
      setOrders((await listReadyOrdersAction()).filter(Boolean) as Order[])
    })

  const readyCount = orders.filter((o) => o.status === 3).length
  const activeCount = orders.filter((o) => o.status === 4).length

  return (
    <div className="portal rider-portal">
      <PortalHeader
        role="Rider"
        userName={email}
        initials="RD"
        notificationCount={online ? readyCount : 0}
        onBell={refresh}
      />

      <main className="rider-shell">
        <label className={`rider-status-card${online ? ' is-online' : ''}`}>
          <div className="rider-status-copy">
            <span className="rider-status-pill">
              <span className={`live-dot${online ? '' : ' is-off'}`} />
              {online ? 'Online' : 'Offline'}
            </span>
            <strong>{online ? 'Receiving nearby pickups' : 'Paused — not receiving jobs'}</strong>
          </div>
          <input
            type="checkbox"
            className="switch switch--lg"
            checked={online}
            aria-label="Toggle online availability"
            onChange={toggleOnline}
          />
        </label>

        <div className="rider-kpis">
          <div className="kpi">
            <span className="kpi-label">Ready pickups</span>
            <strong className="tabular-nums">{readyCount}</strong>
          </div>
          <div className="kpi">
            <span className="kpi-label">Out for delivery</span>
            <strong className="tabular-nums">{activeCount}</strong>
          </div>
          <div className="kpi">
            <span className="kpi-label">Cash in hand</span>
            <strong className="tabular-nums">{formatPKR(cashInHand)}</strong>
            {cashInHand >= MAX_RIDER_CASH_IN_HAND ? (
              <span className="promo-error" role="alert">Limit reached: hand cash to admin before accepting more.</span>
            ) : cashInHand >= MAX_RIDER_CASH_IN_HAND * 0.8 ? (
              <span className="kpi-label">Near the {formatPKR(MAX_RIDER_CASH_IN_HAND)} limit</span>
            ) : null}
          </div>
        </div>

        <div className="rider-jobs-head">
          <h2>Delivery queue</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={refresh}
            disabled={pending}
          >
            <Icon name="refresh" size={15} />
            {pending ? 'Updating…' : 'Refresh'}
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="panel">
            <div className="panel-empty">
              <span className="empty-icon">
                <Icon name="bike" size={24} />
              </span>
              <strong>No jobs right now</strong>
              <p>Ready orders from nearby verified pharmacies will appear here.</p>
            </div>
          </div>
        ) : (
          <ul className="rider-job-list">
            {orders.map((order) => (
              <li key={order.id} className="rider-job-card">
                <div className="rider-job-top">
                  <strong className="order-number rider-job-id">{order.orderNumber}</strong>
                  <Badge tone={order.status === 4 ? 'brand' : 'ok'}>
                    {ORDER_STATES[order.status]}
                  </Badge>
                </div>

                <div className="rider-job-route">
                  <div className="rider-job-point">
                    <Icon name="store" size={16} />
                    <div>
                      <span>Pickup</span>
                      <strong>{order.pharmacy?.name ?? 'Assigned pharmacy'}</strong>
                    </div>
                  </div>
                  {order.area && (
                    <div className="rider-job-point">
                      <Icon name="pin" size={16} />
                      <div>
                        <span>Deliver to</span>
                        <strong>{order.deliveryAddress?.addressLine ?? order.area}</strong>
                      </div>
                    </div>
                  )}
                </div>

                {typeof order.total === 'number' && (
                  <div className="rider-job-meta tabular-nums">
                    <span>Order value</span>
                    <strong>{formatPKR(order.total)}</strong>
                  </div>
                )}

                <div className="rider-job-actions">
                  {order.status === 3 && order.pharmacy?.address && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDirections(order.pharmacy!.address!)}>
                      <Icon name="pin" size={15} />
                      Navigate to pharmacy
                    </button>
                  )}
                  {order.status === 4 && order.deliveryAddress?.addressLine && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDirections(order.deliveryAddress!.addressLine!)}>
                      <Icon name="pin" size={15} />
                      Navigate to customer
                    </button>
                  )}
                  {order.status === 3 && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <label className="switch-row">
                        <span>
                          <strong>Seal intact</strong>
                          <small>Confirm the pharmacy seal is unbroken before pickup.</small>
                        </span>
                        <input
                          type="checkbox"
                          className="switch"
                          checked={!!sealChecked[order.id]}
                          aria-label={`Seal intact for ${order.orderNumber}`}
                          onChange={(event) => {
                            setSealChecked((current) => ({ ...current, [order.id]: event.target.checked }))
                            setJobError(order.id, null)
                          }}
                        />
                      </label>
                      {errors[order.id] ? <p className="promo-error" role="alert">{errors[order.id]}</p> : null}
                      <button
                        type="button"
                        className="btn btn-primary btn-block rider-cta"
                        disabled={!online || pending || !sealChecked[order.id]}
                        onClick={() =>
                          startTransition(async () => {
                            try {
                              const result = await acceptRiderJob(order.id, true)
                              if (!result.ok) {
                                setJobError(order.id, result.error)
                                return
                              }
                              setJobError(order.id, null)
                              if (result.cashInHand !== undefined) setCashInHand(result.cashInHand)
                              await refresh()
                            } catch {
                              setJobError(order.id, 'Could not update this job. Try again.')
                            }
                          })
                        }
                      >
                        <Icon name="bike" size={18} />
                        {online ? 'Accept pickup' : 'Go online to accept'}
                      </button>
                    </div>
                  )}
                  {order.status === 4 && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <label style={{ display: 'grid', gap: 6 }}>
                        <span>Delivery code from customer</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{4}"
                          maxLength={4}
                          autoComplete="one-time-code"
                          aria-label={`4-digit delivery code for ${order.orderNumber}`}
                          className="field-input tabular-nums"
                          style={{ width: 112, letterSpacing: '0.18em' }}
                          value={otp[order.id] ?? ''}
                          onChange={(event) => {
                            const value = event.target.value.replace(/\D/g, '').slice(0, 4)
                            setOtp((current) => ({ ...current, [order.id]: value }))
                            setJobError(order.id, null)
                          }}
                        />
                      </label>
                      {errors[order.id] ? <p className="promo-error" role="alert">{errors[order.id]}</p> : null}
                      <button
                        type="button"
                        className="btn btn-primary btn-block rider-cta"
                        disabled={pending || (otp[order.id] ?? '').length !== 4}
                        onClick={() =>
                          startTransition(async () => {
                            try {
                              const result = await advanceRiderJob(order.id, otp[order.id] ?? '')
                              if (!result.ok) {
                                setJobError(order.id, result.error)
                                return
                              }
                              setJobError(order.id, null)
                              if (result.cashInHand !== undefined) setCashInHand(result.cashInHand)
                              setOtp((current) => {
                                const rest = { ...current }
                                delete rest[order.id]
                                return rest
                              })
                              await refresh()
                            } catch {
                              setJobError(order.id, 'Could not update this job. Try again.')
                            }
                          })
                        }
                      >
                        <Icon name="check" size={18} />
                        Mark delivered
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
