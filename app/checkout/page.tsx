'use client'

import Link from 'next/link'
import { Suspense, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AREAS, formatPKR } from '../../src/data'
import type { AreaId } from '../../src/data'
import { useCart } from '../providers'
import { Badge, StorefrontShell } from '../../src/components'
import { AddressPicker } from '../../src/components/AddressPicker'
import type { PickedAddress } from '../../src/components/AddressPicker'
import { Icon } from '../../src/icons'
import { Skeleton } from '../../src/components/ui/skeleton'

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
  const router = useRouter()
  const cart = useCart()
  const [saved, setSaved] = useState<SavedAddress[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [recipientName, setRecipientName] = useState(() => cart.deliveryAddress?.recipientName ?? '')
  const [phone, setPhone] = useState(() => cart.deliveryAddress?.phone ?? '')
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

  const streetAddress = draft.addressLine.trim()
  const recipient = recipientName.trim()
  const phoneNumber = phone.trim()
  const contactErrors = {
    street: streetAddress ? '' : 'Street address is required.',
    recipient: recipient ? '' : 'Recipient name is required.',
    phone: !phoneNumber
      ? 'Phone number is required.'
      : phoneNumber.replace(/\D/g, '').length < 7
        ? 'Enter a valid phone number.'
        : '',
  }
  const contactReady = !contactErrors.street && !contactErrors.recipient && !contactErrors.phone

  const chooseSaved = (address: SavedAddress) => {
    setSelectedId(address.id)
    setAddressError(null)
    setRecipientName(address.recipientName)
    setPhone(address.phone)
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
    setDraft(next)
  }

  const proceed = async () => {
    if (!contactReady) {
      setAddressError('Complete the street address, recipient name and phone number.')
      return
    }
    if (!cart.pharmacyId || cart.items.length === 0 || placing) return
    cart.setDeliveryAddress({
      ...draft,
      recipientName: recipient,
      phone: phoneNumber,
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
          payment: 'cod',
          customerLat: draft.lat,
          customerLng: draft.lng,
          deliveryAddress: {
            addressLine: streetAddress,
            streetAddress,
            area: draft.area,
            recipientName: recipient,
            phone: phoneNumber,
          },
          promoCode: cart.promoCode,
          lines: cart.items.map((item) => ({ medicineId: item.medicineId, qty: item.qty })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? 'Could not place order')
      cart.clear()
      router.push(`/track?id=${data.id}&token=${data.trackToken}`)
    } catch (e) {
      setPaymentError((e as Error).message)
    } finally {
      setPlacing(false)
    }
  }

  return (
    <section className="system-page checkout-page">
      <div className="wrap">
        <div className="checkout-header">
          <Link href="/browse" className="back-link">
            <Icon name="arrow-left" size={16} />
            Continue shopping
          </Link>

          <span className="eyebrow">Checkout</span>
          <h1 className="display">Cash on Delivery Checkout</h1>
        </div>
        <p className="section-lead">
          Pay cash when your order arrives. No online payment is taken at checkout.
        </p>

        {cart.items.length === 0 ? (
          <div className="empty-state" style={{ marginTop: 24 }}>
            <span className="empty-icon">
              <Icon name="bag" size={24} />
            </span>
            <h2>No items in your cart</h2>
            <p>Add medicines from a verified pharmacy before placing a Cash on Delivery order.</p>
            <Link href="/browse" className="btn btn-primary">
              Browse medicines
            </Link>
          </div>
        ) : (
          <div className="checkout-grid">
            <div className="panel rounded-ms-lg border border-ms-border bg-ms-card shadow-ms-sm">
              <h2 style={{ marginBottom: 14 }}>Payment method</h2>
              <div className="pay-options">
                <label className="pay-option is-active">
                  <input type="radio" name="payment" value="cod" checked readOnly />
                  <Icon name="wallet" size={19} />
                  <span>
                    <strong>Cash on Delivery (COD)</strong>
                    <small>Pay the rider in cash when your order arrives.</small>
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
                            {address.label} Â· {address.recipientName}
                          </strong>
                          <small>
                            {address.addressLine} Â·{' '}
                            {AREAS.find((area) => area.id === address.area)?.short ?? address.area}
                          </small>
                        </span>
                        <span className="pay-radio" aria-hidden="true" />
                      </label>
                    ))}
                  </div>
                )}
                <AddressPicker value={draft} onChange={changeAddress} />
                {contactErrors.street && (
                  <p id="street-address-error" className="promo-error" role="alert">
                    {contactErrors.street}
                  </p>
                )}

                <div className="checkout-contact">
                  <label htmlFor="recipient-name">
                    Recipient name <span className="required-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="recipient-name"
                    name="recipientName"
                    type="text"
                    value={recipientName}
                    onChange={(event) => setRecipientName(event.target.value)}
                    placeholder="Who should receive the order?"
                    aria-invalid={Boolean(contactErrors.recipient)}
                    aria-describedby={contactErrors.recipient ? 'recipient-name-error' : undefined}
                  />
                  {contactErrors.recipient && (
                    <p id="recipient-name-error" className="promo-error" role="alert">
                      {contactErrors.recipient}
                    </p>
                  )}

                  <label htmlFor="recipient-phone">
                    Phone number <span className="required-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="recipient-phone"
                    name="phone"
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="0300-0000000"
                    aria-invalid={Boolean(contactErrors.phone)}
                    aria-describedby={contactErrors.phone ? 'recipient-phone-error' : undefined}
                  />
                  {contactErrors.phone && (
                    <p id="recipient-phone-error" className="promo-error" role="alert">
                      {contactErrors.phone}
                    </p>
                  )}
                </div>

                {addressError && (
                  <p className="promo-error" role="alert">
                    {addressError}
                  </p>
                )}
              </div>

            </div>

            <div className="panel rounded-ms-lg border border-ms-border bg-ms-card shadow-ms-sm">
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
                disabled={placing || !contactReady}
              >
                <Icon name="wallet" size={16} />
                {placing ? 'Placing order…' : `Place COD Order · ${formatPKR(cart.total)}`}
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
      <Suspense
        fallback={
          <div className="wrap py-10">
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-72 w-full" />
            </div>
          </div>
        }
      >
        <CheckoutInner />
      </Suspense>
    </StorefrontShell>
  )
}

