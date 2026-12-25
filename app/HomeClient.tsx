'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { HeroReveal } from '../src/screens/HeroReveal'
import { Home } from '../src/screens/Home'
import { StorefrontShell } from '../src/components'
import { useCart } from './providers'
import type { Offer } from '../src/data'

export function HomeClient({ offers: initialOffers }: { offers: Offer[] }) {
  const cart = useCart()
  const [offers, setOffers] = useState<Offer[]>(initialOffers)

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

  return (
    <StorefrontShell>
      <HeroReveal
        offers={offers}
        area={cart.area}
        onAdd={(offer) => {
          const error = cart.add(offer)
          if (error) toast.error(error)
          else toast.success(`Added ${offer.medicine.name} to cart`)
        }}
      />
      <Home
        area={cart.area}
        offers={offers}
        onAdd={(offer) => {
          const error = cart.add(offer)
          if (error) toast.error(error)
          else toast.success(`Added ${offer.medicine.name} to cart`)
        }}
      />
    </StorefrontShell>
  )
}
