'use client'

import { useEffect, useState } from 'react'
import { Home } from '../src/screens/Home'
import { StorefrontShell, Toast } from '../src/components'
import { useCart } from './providers'
import type { Offer } from '../src/data'

export function HomeClient({ offers: initialOffers }: { offers: Offer[] }) {
  const cart = useCart()
  const [offers, setOffers] = useState<Offer[]>(initialOffers)
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'warn' } | null>(null)

  useEffect(() => {
    if (cart.area === 'gulshan') {
      setOffers(initialOffers)
      return
    }
    const controller = new AbortController()
    fetch(`/api/offers?area=${encodeURIComponent(cart.area)}&limit=100`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => {
        if (Array.isArray(rows)) setOffers(rows)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [cart.area, initialOffers])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <StorefrontShell>
      <Home
        area={cart.area}
        offers={offers}
        onAdd={(offer) => {
          const error = cart.add(offer)
          setToast(
            error
              ? { message: error, tone: 'warn' }
              : { message: `Added ${offer.medicine.name} to basket`, tone: 'ok' },
          )
        }}
      />
      {toast && <Toast message={toast.message} tone={toast.tone} />}
    </StorefrontShell>
  )
}
