'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ORDER_STATES } from '../../src/data'
import { RouteMap, Stepper } from '../../src/components'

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

const LS_ID = 'medswift-order'
const LS_TOKEN = 'medswift-order-token'

function TrackInner() {
  const params = useSearchParams()
  const [orderId, setOrderId] = useState<number | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const urlId = params.get('id')
    const urlToken = params.get('token')
    if (urlId) {
      setOrderId(Number(urlId))
      setToken(urlToken)
      try {
        window.localStorage.setItem(LS_ID, urlId)
        if (urlToken) window.localStorage.setItem(LS_TOKEN, urlToken)
      } catch { /* ignore */ }
    } else {
      try {
        const stored = window.localStorage.getItem(LS_ID)
        const storedToken = window.localStorage.getItem(LS_TOKEN)
        if (stored) setOrderId(Number(stored))
        if (storedToken) setToken(storedToken)
      } catch { /* ignore */ }
    }
  }, [params])

  useEffect(() => {
    if (!orderId) return
    let cancelled = false
    const load = async () => {
      try {
        const query = token ? `?token=${encodeURIComponent(token)}` : ''
        const res = await fetch(`/api/orders/${orderId}${query}`)
        if (!res.ok) {
          if (!cancelled) setError('Order not found or not authorized')
          return
        }
        const data = (await res.json()) as Order
        if (!cancelled) {
          setOrder(data)
          setError(null)
        }
      } catch {
        if (!cancelled) setError('Could not reach the order service')
      }
    }
    load()
    const timer = window.setInterval(load, 3000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [orderId, token])

  if (!orderId) {
    return (
      <main className="page">
        <section className="system-page">
          <div className="wrap">
            <span className="eyebrow">Order tracking</span>
            <h1 className="display">No active order yet</h1>
            <p className="section-lead">Place an order, then track its live status here. Order status changes are managed by the pharmacy and rider.</p>
            <Link href="/browse" className="btn btn-primary" style={{ marginTop: 20, display: 'inline-flex' }}>Browse medicines</Link>
          </div>
        </section>
      </main>
    )
  }

  const delivered = (order?.status ?? 0) >= 5
  const payment = order?.payment ?? 'cod'

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow order-number">Order {order?.orderNumber ?? `MS-${orderId}`}</span>
          <h1 className="display">{ORDER_STATES[order?.status ?? 0]}</h1>
          <p className="section-lead" aria-live="polite">{order?.pharmacy?.name ?? 'Matching pharmacy'} · {order?.area ?? ''}</p>

          <RouteMap progress={order ? Math.min(100, (order.status / 5) * 100) : 0} />
          <Stepper steps={ORDER_STATES} current={order?.status ?? 0} />

          {delivered ? (
            <div className="delivered-card">
              <span className="success-mark" aria-hidden="true">
                <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /><path d="M14 24l7 7 14-14" /></svg>
              </span>
              <div>
                <h2>Delivered to your door</h2>
                <p>{payment === 'cod' ? 'Pay cash on delivery to the rider.' : 'No payment was taken.'}</p>
              </div>
            </div>
          ) : null}
          {error && <p className="section-lead" role="alert">{error}</p>}
        </div>
      </section>
    </main>
  )
}

export default function TrackPage() {
  return (
    <Suspense fallback={<main className="page"><div className="wrap"><p className="section-lead">Loading order…</p></div></main>}>
      <TrackInner />
    </Suspense>
  )
}
