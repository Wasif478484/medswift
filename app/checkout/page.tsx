'use client'

import Link from 'next/link'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AREAS, formatPKR } from '../../src/data'
import type { AreaId } from '../../src/data'
import { useCart } from '../providers'
import { Badge, StorefrontShell } from '../../src/components'
import { AddressPicker } from '../../src/components/AddressPicker'
import type { PickedAddress } from '../../src/components/AddressPicker'
import { Icon } from '../../src/icons'

interface SavedAddress {
  id: string
  label: string
  recipientName: string
  phone: string
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
  isDefault: boolean
}

function CheckoutInner() {
  const params = useSearchParams()
  const cart = useCart()
  const initialMethod = params.get('method') === 'wallet' ? 'wallet' : 'card'
  const [method, setMethod] = useState<'card' | 'wallet'>(initialMethod)
  const [prepared, setPrepared] = useState(false)
  const [saved, setSaved] = useState<SavedAddress[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  // One stable key per checkout mount so retries/double clicks cannot duplicate an order.
  const [idempotencyKey] = useState(() => `${Date.now()}-${crypto.randomUUID()}`)
  const [draft, setDraft] = useState<PickedAddress>(() => ({
    addressLine: cart.deliveryAddress?.addressLine ?? '',
    area: cart.deliveryAddress?.area ?? cart.area,
    lat: cart.deliveryAddress?.lat ?? null,
    lng: cart.deliveryAddress?.lng ?? null,
  }))

  useEffect(() => {
    let active = true
    fetch('/api/addresses')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return
        setSaved(Array.isArray(data.addresses) ? data.addresses : [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const chooseSaved = (address: SavedAddress) => {
    setSelectedId(address.id)
    setAddressError(null)
    setPrepared(false)
    setDraft({
      addressLine: address.addressLine,
      area: address.area,
      lat: address.lat,
      lng: address.lng,
    })
  }

  const changeAddress = (next: PickedAddress) => {
    setSelectedId(null)
    setAddressError(null)
    setPrepared(false)
    setDraft(next)
  }

  const proceed = async () => {
    if (!draft.addressLine.trim()) {
      setAddressError('Choose a saved address or enter your delivery address first.')
      return
    }
    if (!cart.pharmacyId || cart.items.length === 0 || placing) return
    const chosen = saved.find((address) => address.id === selectedId)
    cart.setDeliveryAddress({
      ...draft,
      recipientName: chosen?.recipientName,
      phone: chosen?.phone,
    })
    if (draft.area !== cart.area) cart.setArea(draft.area)
    setAddressError(null)
    setPaymentError(null)
    setPlacing(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          pharmacyId: cart.pharmacyId,
          area: draft.area,
          payment: 'online',
          customerLat: draft.lat,
          customerLng: draft.lng,
          deliveryAddress: {
            addressLine: draft.addressLine,
            area: draft.area,
            recipientName: chosen?.recipientName ?? '',
            phone: chosen?.phone ?? '',
          },
          promoCode: cart.promoCode,
          lines: cart.items.map((item) => ({ medicineId: item.medicineId, qty: item.qty })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Could not start payment')
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl)
        return
      }
      setPrepared(true)
      setPaymentError('Order reserved, but online payment is not configured in this environment.')
    } catch (e) {
      setPaymentError((e as Error).message)
    } finally {
      setPlacing(false)
    }
  }

  return (
    <section className="system-page">
      <div className="wrap">
        <Link href="/browse" className="back-link">
          <Icon name="arrow-left" size={16} />
          Continue shopping
        </Link>

        <span className="eyebrow">Checkout</span>
        <h1 className="display">Online Payment Checkout</h1>
        <p className="section-lead">
          Cash on Delivery is disabled. Review your items and prepare your order for Online Payment.
        </p>

        {cart.items.length === 0 ? (
          <div className="empty-state" style={{ marginTop: 24 }}>
            <span className="empty-icon">
              <Icon name="bag" size={24} />
            </span>
            <h2>No items in your basket</h2>
            <p>Add medicines from a verified pharmacy before proceeding to online payment.</p>
            <Link href="/browse" className="btn btn-primary">
              Browse medicines
            </Link>
          </div>
        ) : (
          <div className="checkout-grid">
            <div className="panel">
              <h2 style={{ marginBottom: 14 }}>Select Online Payment method</h2>
              <div className="pay-options">
                <label className={`pay-option${method === 'card' ? ' is-active' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value="card"
                    checked={method === 'card'}
                    onChange={() => setMethod('card')}
                  />
                  <Icon name="card" size={19} />
                  <span>
                    <strong>Debit / Credit Card</strong>
                    <small>Visa, Mastercard — Online Payment</small>
                  </span>
                  <span className="pay-radio" aria-hidden="true" />
                </label>

                <label className={`pay-option${method === 'wallet' ? ' is-active' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value="wallet"
                    checked={method === 'wallet'}
                    onChange={() => setMethod('wallet')}
                  />
                  <Icon name="wallet" size={19} />
                  <span>
                    <strong>Mobile Wallet</strong>
                    <small>JazzCash or Easypaisa — Online Payment</small>
                  </span>
                  <span className="pay-radio" aria-hidden="true" />
                </label>
              </div>

              <div className="cart-section" style={{ marginTop: 20 }}>
                <h3>Delivery address</h3>
                {saved.length > 0 && (
                  <div className="pay-options" style={{ marginBottom: 12 }}>
                    {saved.map((address) => (
                      <label
                        key={address.id}
                        className={`pay-option${selectedId === address.id ? ' is-active' : ''}`}
                      >
                        <input
                          type="radio"
                          name="saved-address"
                          checked={selectedId === address.id}
                          onChange={() => chooseSaved(address)}
                        />
                        <Icon name="pin" size={19} />
                        <span>
                          <strong>
                            {address.label} · {address.recipientName}
                          </strong>
                          <small>
                            {address.addressLine} ·{' '}
                            {AREAS.find((area) => area.id === address.area)?.short ?? address.area}
                          </small>
                        </span>
                        <span className="pay-radio" aria-hidden="true" />
                      </label>
                    ))}
                  </div>
                )}
                <AddressPicker value={draft} onChange={changeAddress} />
                {addressError && (
                  <p className="promo-error" role="alert">
                    {addressError}
                  </p>
                )}
              </div>

              {prepared && (
                <div className="rx-received" role="status" style={{ marginTop: 18 }}>
                  <span className="rx-received-icon">
                    <Icon name="shield" size={15} />
                  </span>
                  <div>
                    <strong>Order reserved ({method === 'card' ? 'Card' : 'Mobile Wallet'})</strong>
                    <p>
                      Delivering to {draft.addressLine} (
                      {AREAS.find((area) => area.id === draft.area)?.short ?? draft.area}). Online payment is not
                      configured in this environment, so no charge was made for{' '}
                      <span className="tabular-nums">{formatPKR(cart.total)}</span>.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <div>
                  <h2>Order summary</h2>
                  <span className="panel-sub">{cart.pharmacyName}</span>
                </div>
                {cart.promoCode && <Badge tone="ok">{cart.promoCode}</Badge>}
              </div>

              <div className="cart-summary">
                <div><span>Items ({cart.count})</span><span className="tabular-nums">{formatPKR(cart.subtotal)}</span></div>
                <div><span>Delivery</span><span className="tabular-nums">{cart.fee === 0 ? 'Free' : formatPKR(cart.fee)}</span></div>
                {cart.discount > 0 && (
                  <div><span>Promo ({cart.promoCode})</span><span className="tabular-nums">-{formatPKR(cart.discount)}</span></div>
                )}
                <div className="cart-summary-total"><span>Total</span><strong className="tabular-nums">{formatPKR(cart.total)}</strong></div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block"
                style={{ marginTop: 20 }}
                onClick={proceed}
              >
                <Icon name="card" size={16} />
                {placing ? 'Starting payment…' : `Proceed to Online Payment · ${formatPKR(cart.total)}`}
              </button>
              {paymentError && (
                <p className="promo-error" role="alert" style={{ marginTop: 10 }}>
                  {paymentError}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default function CheckoutPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="wrap" style={{ padding: '40px 0' }}>Loading checkout…</div>}>
        <CheckoutInner />
      </Suspense>
    </StorefrontShell>
  )
}
