'use client'

import { useEffect, useState, useTransition } from 'react'
import { ORDER_STATES, formatPKR } from '../../src/data'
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
}: {
  initialOrders: Order[]
  email: string
  initialOnline: boolean
}) {
  const [online, setOnline] = useState(initialOnline)
  const [orders, setOrders] = useState(initialOrders)
  const [pending, startTransition] = useTransition()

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
                    <button
                      type="button"
                      className="btn btn-primary btn-block rider-cta"
                      disabled={!online || pending}
                      onClick={() =>
                        startTransition(async () => {
                          await acceptRiderJob(order.id)
                          await refresh()
                        })
                      }
                    >
                      <Icon name="bike" size={18} />
                      {online ? 'Accept pickup' : 'Go online to accept'}
                    </button>
                  )}
                  {order.status === 4 && (
                    <button
                      type="button"
                      className="btn btn-primary btn-block rider-cta"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          await advanceRiderJob(order.id)
                          await refresh()
                        })
                      }
                    >
                      <Icon name="check" size={18} />
                      Mark delivered
                    </button>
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
