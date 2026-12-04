'use client'

import { useRouter } from 'next/navigation'

import { formatPKR } from '../../src/data'
import { useCart } from '../providers'
import { SiteHeader } from '../../src/components'


export default function CartPage() {
  const router = useRouter()
  const cart = useCart()

  return (
    <div className="app">
      <SiteHeader
        area={cart.area}
        onArea={cart.setArea}
        cartCount={cart.count}
        onHome={() => router.push('/')}
        onSearch={() => router.push('/browse')}
        onHow={() => router.push('/#how')}
        onRx={() => router.push('/rx')}
        onPortal={() => router.push('/sign-in')}
        onCart={() => {}}
        onAccount={() => router.push('/account')}
      />
      <main className="page">
        <section className="system-page">
          <div className="wrap">
            <span className="eyebrow">Basket</span>
            <h1 className="display">Your basket</h1>
            {cart.items.length === 0 ? (
              <p className="section-lead">Your basket is empty. Add medicines from a nearby pharmacy.</p>
            ) : (
              <>
                <p className="section-lead">{cart.pharmacyName} · one pharmacy per basket</p>
                <div className="orders-list" style={{ marginTop: 24 }}>
                  {cart.items.map((item) => (
                    <div className="portal-order" key={item.medicineId}>
                      <div>
                        <strong>{item.name}</strong>
                        <span>{formatPKR(item.price)} each</span>
                      </div>
                      <div className="portal-order-actions">
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={`Decrease ${item.name}`} onClick={() => cart.updateQty(item.medicineId, item.qty - 1)}>-</button>
                        <strong className="order-number">{item.qty}</strong>
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={`Increase ${item.name}`} disabled={item.qty >= item.maxQty} onClick={() => cart.updateQty(item.medicineId, item.qty + 1)}>+</button>
                        <strong className="order-number">{formatPKR(item.price * item.qty)}</strong>
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove ${item.name}`} onClick={() => cart.remove(item.medicineId)}>Remove</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-summary" style={{ marginTop: 24, maxWidth: 420 }}>
                  <div><span>Subtotal</span><span className="order-number">{formatPKR(cart.subtotal)}</span></div>
                  <div><span>Delivery</span><span className="order-number">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span></div>
                  <div className="cart-summary-total"><span>Total</span><strong className="order-number">{formatPKR(cart.total)}</strong></div>
                </div>
                <button type="button" className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => router.push('/checkout')}>
                  Checkout
                </button>
                <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => cart.clear()}>Clear basket</button>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}


