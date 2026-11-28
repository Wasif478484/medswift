'use client'

import { useState, useTransition } from 'react'
import { ORDER_STATES } from '../../src/data'
import { acceptRiderJob, advanceRiderJob, listReadyOrdersAction } from './actions'

type Order = { id: number; orderNumber: string; status: number; pharmacy: { name: string } | null }

export function RiderView({ initialOrders, email }: { initialOrders: Order[]; email: string }) {
  const [online, setOnline] = useState(true)
  const [orders, setOrders] = useState(initialOrders)
  const [pending, startTransition] = useTransition()

  const refresh = () => startTransition(async () => {
    setOrders((await listReadyOrdersAction()).filter(Boolean) as Order[])
  })

  return (
    <main className="page page--portal">
      <section className="portal-top">
        <div className="wrap portal-top-inner">
          <div>
            <span className="eyebrow">Rider portal</span>
            <h1 className="display">{email}</h1>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOnline((v) => !v)}>
            {online ? 'Go offline' : 'Go online'}
          </button>
        </div>
      </section>
      <div className="wrap portal-body">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Available jobs</h2>
              <p className="panel-sub">{online ? 'Online' : 'Offline'}</p>
            </div>
            <button type="button" className="text-link" onClick={refresh} disabled={pending}>
              Refresh
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="panel-sub">No jobs right now.</p>
          ) : (
            <ul className="orders-list">
              {orders.map((order) => (
                <li key={order.id} className="portal-order">
                  <div>
                    <strong className="order-number">{order.orderNumber}</strong>
                    <span>{ORDER_STATES[order.status]}</span>
                  </div>
                  <div className="portal-order-actions">
                    {online && order.status === 3 && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => startTransition(async () => { await acceptRiderJob(order.id); await refresh() })}>
                        Accept
                      </button>
                    )}
                    {order.status === 4 && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => startTransition(async () => { await advanceRiderJob(order.id); await refresh() })}>
                        Mark delivered
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
