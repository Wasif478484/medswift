'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPKR } from '../../src/data'
import { useCart } from '../providers'
import { Badge, StorefrontShell } from '../../src/components'
import { Icon } from '../../src/icons'

export default function CartPage() {
  const router = useRouter()
  const cart = useCart()
  const [promoInput, setPromoInput] = useState('')

  const handlePromo = async (event: React.FormEvent) => {
    event.preventDefault()
    const ok = await cart.applyPromo(promoInput)
    if (ok) setPromoInput('')
  }

  return (
    <StorefrontShell>
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Basket</span>
          <h1 className="display">Your basket</h1>
          {cart.items.length === 0 ? (
            <div className="empty-state" style={{ marginTop: 20 }}>
              <span className="empty-icon">
                <Icon name="bag" size={24} />
              </span>
              <h2>Your basket is empty</h2>
              <p>Add medicines from a nearby verified pharmacy to continue.</p>
              <button type="button" className="btn btn-primary" onClick={() => router.push('/browse')}>
                Browse medicines
              </button>
            </div>
          ) : (
            <div className="cart-page-grid">
              <div>
                <p className="section-lead">{cart.pharmacyName} · one pharmacy per basket</p>
                <div className="orders-list" style={{ marginTop: 20 }}>
                  {cart.items.map((item) => (
                    <div className="portal-order" key={item.medicineId}>
                      <div>
                        <strong>{item.name}</strong>
                        <span className="tabular-nums">{formatPKR(item.price)} each</span>
                      </div>
                      <div className="portal-order-actions">
                        <div className="qty">
                          <button
                            type="button"
                            aria-label={`Decrease ${item.name}`}
                            onClick={() => cart.updateQty(item.medicineId, item.qty - 1)}
                          >
                            <Icon name="minus" size={14} />
                          </button>
                          <span className="tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            aria-label={`Increase ${item.name}`}
                            disabled={item.qty >= item.maxQty}
                            onClick={() => cart.updateQty(item.medicineId, item.qty + 1)}
                          >
                            <Icon name="plus" size={14} />
                          </button>
                        </div>
                        <strong className="order-number tabular-nums">{formatPKR(item.price * item.qty)}</strong>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => cart.remove(item.medicineId)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel" style={{ maxWidth: 420 }}>
                <h2 style={{ marginBottom: 12 }}>Order summary</h2>
                {cart.promoCode ? (
                  <div className="promo-applied" style={{ marginBottom: 12 }}>
                    <span>
                      <Badge tone="ok">{cart.promoCode}</Badge>
                      <span className="tabular-nums"> -{formatPKR(cart.discount)}</span>
                    </span>
                    <button type="button" className="cart-remove" onClick={cart.clearPromo}>
                      Remove
                    </button>
                  </div>
                ) : (
                  <form className="promo-form" onSubmit={handlePromo} style={{ marginBottom: 12 }}>
                    <label className="sr-only" htmlFor="cart-promo-code">Promo code</label>
                    <input
                      id="cart-promo-code"
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Enter promo code"
                    />
                    <button type="submit" className="btn btn-ghost btn-sm" disabled={cart.promoLoading}>
                      {cart.promoLoading ? 'Checking…' : 'Apply'}
                    </button>
                  </form>
                )}
                {cart.promoError && (
                  <p className="promo-error" role="alert" style={{ marginBottom: 12 }}>
                    {cart.promoError}
                  </p>
                )}

                <div className="cart-summary">
                  <div><span>Subtotal</span><span className="tabular-nums">{formatPKR(cart.subtotal)}</span></div>
                  <div><span>Delivery</span><span className="tabular-nums">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span></div>
                  {cart.discount > 0 && (
                    <div><span>Promo ({cart.promoCode})</span><span className="tabular-nums">-{formatPKR(cart.discount)}</span></div>
                  )}
                  <div className="cart-summary-total"><span>Total</span><strong className="tabular-nums">{formatPKR(cart.total)}</strong></div>
                </div>

                <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => router.push('/checkout')}
                  >
                    Proceed to Checkout
                    <Icon name="arrow-right" size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => cart.clear()}
                  >
                    Clear basket
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </StorefrontShell>
  )
}
