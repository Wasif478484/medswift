'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPKR } from '../../src/data'
import { useCart } from '../providers'

export default function CheckoutPage() {
  const router = useRouter()
  const cart = useCart()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // One stable key per checkout mount: retries/double-clicks reuse it, no duplicate orders.
  const [idempotencyKey] = useState(() => `${Date.now()}-${crypto.randomUUID()}`)

  const place = async () => {
    if (!cart.pharmacyId || cart.items.length === 0 || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          pharmacyId: cart.pharmacyId,
          area: cart.area,
          payment: 'cod',
          lines: cart.items.map((i) => ({ medicineId: i.medicineId, qty: i.qty })),
        }),
      })
      if (!res.ok) throw new Error((await res.json()).error ?? 'Could not place order')
      const order = await res.json()
      // Link approved prescription to the created order; never block order success on linkage failure.
      const prescriptionId = cart.items.find((i) => i.prescriptionId)?.prescriptionId
      if (prescriptionId) {
        try {
          await fetch(`/api/prescriptions/${prescriptionId}/link-order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: order.id }),
          })
        } catch { /* order exists; linkage reported server-side */ }
      }
      cart.clear()
      router.push(`/track?id=${order.id}&token=${order.trackToken}`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Checkout</span>
          <h1 className="display">Review your order</h1>
          <p className="section-lead">Cash on delivery. No payment is taken now; nothing is charged at checkout.</p>

          <div className="filter-block" style={{ maxWidth: 420, marginTop: 24 }}>
            <div className="filter-label"><strong>Payment</strong></div>
            <label className="radio-row">
              <input type="radio" name="payment" checked readOnly />
              <span>Cash on delivery</span>
            </label>
            <label className="radio-row" style={{ opacity: 0.45 }} aria-disabled="true">
              <input type="radio" name="payment" disabled />
              <span>Card — not available</span>
            </label>
            <label className="radio-row" style={{ opacity: 0.45 }} aria-disabled="true">
              <input type="radio" name="payment" disabled />
              <span>Mobile wallet — not available</span>
            </label>
          </div>

          <div className="cart-summary" style={{ marginTop: 24, maxWidth: 420 }}>
            <div><span>Subtotal</span><span className="order-number">{formatPKR(cart.subtotal)}</span></div>
            <div><span>Delivery</span><span className="order-number">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span></div>
            <div className="cart-summary-total"><span>Total</span><strong className="order-number">{formatPKR(cart.total)}</strong></div>
          </div>

          {error && <p className="section-lead" style={{ color: 'var(--accent)' }} role="alert">{error}</p>}
          <button type="button" className="btn btn-primary" style={{ marginTop: 20 }} onClick={place} disabled={loading || cart.items.length === 0}>
            {loading ? 'Placing order…' : 'Place order'}
          </button>
        </div>
      </section>
    </main>
  )
}
