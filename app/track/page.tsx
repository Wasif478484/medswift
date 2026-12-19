'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ORDER_STATES } from '../../src/data'
import { Stepper, StorefrontShell } from '../../src/components'
import { QualityReportButton } from '../account/ReorderButton'
import type { LatLng } from '../../src/maps/geo'
import { Skeleton } from '../../src/components/ui/skeleton'
import { LiveTrackMap } from './LiveTrackMap'

type OrderLine = {
  medicine: { id: string; name: string; brand?: string | null; manufacturer?: string | null }
  qty: number
  price: number
}
type Order = {
  id: number
  orderNumber: string
  status: number
  batchNumber?: string | null
  packingPhotoUrl?: string | null
  pharmacy: { name: string; address?: string } | null
  area: string
  payment: string
  subtotal: number
  fee: number
  total: number
  lines: OrderLine[]
  deliveryAddress?: { addressLine?: string } | null
  pharmacyLocation?: (LatLng & { name: string; address: string }) | null
  customerLocation?: LatLng | null
  riderLocation?: (LatLng & { updatedAt: string | null }) | null
  deliveryOtp?: string | null
  etaMin?: number | null
}

const LS_ID = 'medswift-order'
const LS_TOKEN = 'medswift-order-token'
const LIVE_POLL_MS = 4000
const IDLE_POLL_MS = 10000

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
    let timer: number | undefined
    const load = async () => {
      // Poll fast only while the rider is out; otherwise refresh slowly.
      let nextDelay = IDLE_POLL_MS
      try {
        const query = token ? `?token=${encodeURIComponent(token)}` : ''
        const res = await fetch(`/api/orders/${orderId}${query}`)
        if (!res.ok) {
          if (!cancelled) setError('Order not found or not authorized')
        } else {
          const data = (await res.json()) as Order
          if (!cancelled) {
            setOrder(data)
            setError(null)
            if (data.status === 4) nextDelay = LIVE_POLL_MS
          }
        }
      } catch {
        if (!cancelled) setError('Could not reach the order service')
      }
      if (!cancelled) timer = window.setTimeout(load, nextDelay)
    }
    load()
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [orderId, token])

  if (!orderId) {
    return (
      <section className="system-page tracking-page">
        <div className="wrap track-wrap track-wrap--empty">
          <span className="eyebrow">Order tracking</span>
          <h1 className="display">No active order yet</h1>
          <p className="section-lead">Place an order, then track its live status here. Order status changes are managed by the pharmacy and rider.</p>
          <form className="track-lookup" action="/track" method="get">
            <label htmlFor="order-number">Order number</label>
            <div className="track-lookup-row">
              <input id="order-number" name="id" type="text" placeholder="MS-123" autoComplete="off" required />
              <button type="submit" className="btn btn-primary">Track order</button>
            </div>
            <label htmlFor="tracking-token">Tracking token</label>
            <div className="track-lookup-row">
              <input id="tracking-token" name="token" type="text" placeholder="Paste token from your order link" autoComplete="off" />
            </div>
          </form>
          <div className="track-empty-links">
            <Link href="/browse" className="btn btn-ghost">Browse medicines</Link>
            <Link href="/sign-in" className="text-link">Sign in to view your orders</Link>
          </div>
        </div>
      </section>
    )
  }

  const delivered = (order?.status ?? 0) >= 5
  const payment = order?.payment ?? 'cod'

  return (
    <section className="system-page tracking-page">
      <div className="wrap track-wrap">
        <span className="eyebrow order-number">Order {order?.orderNumber ?? `MS-${orderId}`}</span>
        <h1 className="display">{ORDER_STATES[order?.status ?? 0]}</h1>
        <p className="section-lead" aria-live="polite">{order?.pharmacy?.name ?? 'Matching pharmacy'} · {order?.area ?? ''}</p>

        {order?.deliveryOtp ? (
          <div className="summary-card track-otp-card" style={{ marginTop: 16 }}>
            <h2 className="tabular-nums">Delivery OTP: {order.deliveryOtp}</h2>
            <p className="track-note" style={{ marginTop: 6 }}>Share this code with the rider when your order arrives.</p>
          </div>
        ) : null}

        <div style={{ marginTop: 16 }}>
          <LiveTrackMap order={order} />
        </div>

        <div className="track-stepper-wrap" style={{ marginTop: 16 }}>
          <Stepper steps={ORDER_STATES} current={order?.status ?? 0} />
        </div>

        {order ? (
          <div className="summary-card" style={{ marginTop: 16 }}>
            <h2 style={{ fontSize: '0.9375rem', fontWeight: 600 }}>Packing details</h2>
            <div className="summary-lines" style={{ paddingBottom: 0 }}>
              {order.lines.map((line, index) => (
                <div className="summary-line" key={`${line.medicine.id}-${index}`}>
                  <div>
                    <strong>{line.medicine.brand || line.medicine.name}</strong>
                    <span>{line.medicine.manufacturer}</span>
                  </div>
                  <span className="tabular-nums">×{line.qty}</span>
                </div>
              ))}
            </div>
            <div className="rider-job-meta">
              <span>Batch number</span>
              <strong className="order-number tabular-nums">{order.batchNumber ?? 'Not recorded'}</strong>
            </div>
            <div style={{ marginTop: 10 }}>
              {order.packingPhotoUrl ? (
                <a
                  className="text-link"
                  href={`/api/orders/${order.id}/packing-photo${token ? `?token=${encodeURIComponent(token)}` : ''}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View packing photo
                </a>
              ) : (
                <p className="track-note" style={{ padding: 0 }}>No packing photo recorded</p>
              )}
            </div>
          </div>
        ) : null}

        {order ? (
          <div style={{ marginTop: 16 }}>
            <QualityReportButton orderId={order.id} token={token} />
          </div>
        ) : null}

        {delivered ? (
          <div className="delivered-card">
            <span className="success-mark" aria-hidden="true">
              <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" /><path d="M14 24l7 7 14-14" /></svg>
            </span>
            <div>
              <h2>Delivered to your door</h2>
              <p>{payment === 'cod' ? 'Pay cash on delivery to the rider.' : 'Paid online.'}</p>
            </div>
          </div>
        ) : null}
        {error && <p className="section-lead" role="alert">{error}</p>}
      </div>
    </section>
  )
}

export default function TrackPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="wrap py-10">
            <Skeleton className="mb-4 h-12 w-2/3" />
            <Skeleton className="mb-4 h-72 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        }
      >
        <TrackInner />
      </Suspense>
    </StorefrontShell>
  )
}
