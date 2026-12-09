'use client'

import { useEffect, useMemo, useState } from 'react'
import type { Offer } from '../../src/data'
import { useCart } from '../providers'

interface RxCartItem {
  medicineId: string
  qty: number
}

export default function RxToCartButton({
  prescriptionId,
  pharmacyId,
  items,
  label,
}: {
  prescriptionId: string
  pharmacyId: string
  items: RxCartItem[]
  label?: string
}) {
  const cart = useCart()
  const [stock, setStock] = useState<{ pharmacyId: string; offers: Offer[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  // The cart adds one item per call, so items are queued and consumed one per render.
  const [queue, setQueue] = useState<{ offer: Offer; qty: number }[] | null>(null)
  const offers = stock?.pharmacyId === pharmacyId ? stock.offers : null

  useEffect(() => {
    let cancelled = false
    fetch(`/api/offers?pharmacy=${encodeURIComponent(pharmacyId)}&limit=100`)
      .then((res) => {
        if (!res.ok) throw new Error('offers')
        return res.json()
      })
      .then((data: Offer[]) => {
        if (!cancelled) setStock({ pharmacyId, offers: Array.isArray(data) ? data : [] })
      })
      .catch(() => {
        if (!cancelled) setError('Could not load live stock. Nothing was added.')
      })
    return () => {
      cancelled = true
    }
  }, [pharmacyId])

  const matched = useMemo(() => {
    if (!offers) return null
    return items.map((item) => {
      const offer = offers.find((o) => o.medicine.id === item.medicineId && o.qty > 0) ?? null
      return offer ? { offer, qty: Math.min(item.qty, offer.qty) } : null
    })
  }, [offers, items])

  const unavailable = matched?.some((entry) => entry === null) ?? false
  const total = matched?.reduce((sum, entry) => sum + (entry ? entry.offer.price * entry.qty : 0), 0) ?? 0

  // Deliberately keyed on queue only: cart identity changes after each add, and re-running
  // on it would add the same head twice.
  useEffect(() => {
    if (!queue || queue.length === 0) return
    const [head, ...rest] = queue
    const err = cart.add(head.offer, head.qty, prescriptionId)
    if (err) {
      setError(err)
      setQueue(null)
      return
    }
    setQueue(rest.length ? rest : null)
    if (rest.length === 0) setAdded(true)
  }, [queue])

  const convert = () => {
    setAdded(false)
    if (cart.pharmacyId && cart.pharmacyId !== pharmacyId) {
      setError('Your basket has items from another pharmacy. Clear it before converting this prescription.')
      return
    }
    if (!matched) {
      setError((prev) => prev ?? 'Live stock is still loading. Try again in a moment.')
      return
    }
    if (!matched.length) {
      setError('No recommended medicines to add.')
      return
    }
    if (unavailable) {
      setError('Some recommended medicines are no longer in stock. Nothing was added.')
      return
    }
    setError(null)
    setQueue(matched.filter((entry): entry is NonNullable<typeof entry> => entry !== null))
  }

  return (
    <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}>
      <button
        type="button"
        className="btn btn-primary btn-sm tabular-nums"
        onClick={convert}
        disabled={queue !== null}
      >
        {label ?? `Convert to Cart${matched && !unavailable ? ` (PKR ${total.toLocaleString('en-PK')})` : ''}`}
      </button>
      {added ? <p className="panel-sub" style={{ margin: 0 }}>Added to cart.</p> : null}
      {error ? (
        <p className="panel-sub" role="alert" style={{ margin: 0, color: 'var(--accent)' }}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
