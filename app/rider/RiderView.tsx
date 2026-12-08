'use client'

import { useState, useTransition } from 'react'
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
}

export function RiderView({ initialOrders, email }: { initialOrders: Order[]; email: string }) {
  const [online, setOnline] = useState(true)
  const [orders, setOrders] = useState(initialOrders)
  const [pending, startTransition] = useTransition()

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
            onChange={() => setOnline((v) => !v)}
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
                        <strong>{order.area}</strong>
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
