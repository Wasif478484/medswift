'use client'

import { useEffect, useState } from 'react'
import { ORDER_STATES } from '../../src/data'
import { RouteMap, Stepper } from '../../src/components'
import { Icon } from '../../src/icons'

type OrderLine = { medicine: { id: string; name: string }; qty: number; price: number }
type Order = {
  id: number
  orderNumber: string
  status: number
  pharmacy: { name: string } | null
  area: string
  payment: string
  subtotal: number
  fee: number
  total: number
  lines: OrderLine[]
}

export default function TrackPage() {
  const [orderId, setOrderId] = useState<number | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const stored = window.localStorage.getItem('medswift-order')
    if (stored) setOrderId(Number(stored))
  }, [])

  useEffect(() => {
    if (!orderId) return
    let cancelled = false
    const load = async () => {
      const res = await fetch(`/api/orders/${orderId}`)
      if (!res.ok) {
        if (!cancelled) setError('Order not found')
        return
      }
      const data = (await res.json()) as Order
      if (!cancelled) setOrder(data)
    }
    load()
    const timer = window.setInterval(load, 3000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [orderId])

  const createDemoOrder = async () => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pharmacyId: 'amin',
        area: 'gulshan',
        payment: 'cod',
        lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
      }),
    })
    if (!res.ok) {
      setError('Could not create an order')
      return
    }
    const data = (await res.json()) as Order
    window.localStorage.setItem('medswift-order', String(data.id))
    setOrderId(data.id)
    setOrder(data)
  }

  const advance = async () => {
    if (!orderId) return
    const res = await fetch(`/api/orders/${orderId}`, { method: 'POST' })
    if (res.ok) setOrder((await res.json()) as Order)
  }

  if (!orderId) {
    return (
      <main className="page">
        <section className="system-page">
          <div className="wrap">
            <span className="eyebrow">Order tracking</span>
            <h1 className="display">No active order yet</h1>
            <p className="section-lead">
              Place a demo order to watch the single shared status move from
              pharmacy matching to delivery.
            </p>
            <button type="button" className="btn btn-primary" onClick={createDemoOrder}>
              Place a demo order
            </button>
            {error && <p className="section-lead">{error}</p>}
          </div>
        </section>
      </main>
    )
  }

  const delivered = (order?.status ?? 0) >= 5

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow order-number">Order {order?.orderNumber ?? '...'}</span>
          <h1 className="display">{ORDER_STATES[order?.status ?? 0]}</h1>
          <p className="section-lead">
            {order?.pharmacy?.name ?? 'Matching pharmacy'} · {order?.area ?? ''}
          </p>

          <RouteMap progress={order ? Math.min(100, (order.status / 5) * 100) : 0} />

          <Stepper steps={ORDER_STATES} current={order?.status ?? 0} />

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
                <p>Paid with cash on delivery. Your medicines are with you.</p>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-primary" onClick={advance}>
              Advance status
            </button>
          )}
          {error && <p className="section-lead">{error}</p>}
        </div>
      </section>
    </main>
  )
}
