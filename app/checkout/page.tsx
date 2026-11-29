'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPKR } from '../../src/data'
import type { AreaId, PaymentMethod } from '../../src/data'
import { useCart } from '../providers'

export default function CheckoutPage() {
  const router = useRouter()
  const cart = useCart()
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const place = async () => {
    if (!cart.pharmacyId || cart.items.length === 0) return
    setLoading(true)
    setError(null)
    try {
      const sessionRes = await fetch('/api/auth/session')
      const session = await sessionRes.json().catch(() => ({}))
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        },
        body: JSON.stringify({
          pharmacyId: cart.pharmacyId,
          area: 'gulshan' as AreaId,
          payment,
          customerEmail: session?.user?.email ?? null,
          lines: cart.items.map((i) => ({ medicineId: i.medicineId, qty: i.qty, price: i.price })),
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
        } catch { /* swallow */ }
      }
      cart.clear()
      router.push(`/track?id=${order.id}`)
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
          <p className="section-lead">Demo checkout — no real payment is taken.</p>

          <div className="filter-block" style={{ maxWidth: 420, marginTop: 24 }}>
            <div className="filter-label"><strong>Payment</strong></div>
            {(['cod', 'card', 'wallet'] as PaymentMethod[]).map((m) => (
              <label className="radio-row" key={m}>
                <input type="radio" name="payment" checked={payment === m} onChange={() => setPayment(m)} />
                <span>{m === 'cod' ? 'Cash on delivery' : m === 'card' ? 'Card' : 'Mobile wallet'}</span>
              </label>
            ))}
          </div>

          <div className="cart-summary" style={{ marginTop: 24, maxWidth: 420 }}>
            <div><span>Subtotal</span><span className="order-number">{formatPKR(cart.subtotal)}</span></div>
            <div><span>Delivery</span><span className="order-number">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span></div>
            <div className="cart-summary-total"><span>Total</span><strong className="order-number">{formatPKR(cart.total)}</strong></div>
          </div>

          {error && <p className="section-lead" style={{ color: 'var(--accent)' }}>{error}</p>}
          <button type="button" className="btn btn-primary" style={{ marginTop: 20 }} onClick={place} disabled={loading || cart.items.length === 0}>
            {loading ? 'Placing order…' : 'Place order'}
          </button>
        </div>
      </section>
    </main>
  )
}
