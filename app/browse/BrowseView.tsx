'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useCart } from '../providers'
import { Search } from '../../src/screens/Search'
import { StorefrontShell } from '../../src/components'
import type { AreaId, Category, Offer } from '../../src/data'

export function BrowseView({
  offers,
  query,
  area,
  category,
  pharmacyFilter,
}: {
  offers: Offer[]
  query: string
  area: AreaId
  category: Category | null
  pharmacyFilter: string | null
}) {
  const router = useRouter()
  const cart = useCart()

  const go = (next: {
    q?: string
    area?: AreaId
    category?: Category | null
    pharmacy?: string | null
  }) => {
    const params = new URLSearchParams()
    const q = next.q ?? query
    const a = next.area ?? area
    const c = next.category === undefined ? category : next.category
    const p = next.pharmacy === undefined ? pharmacyFilter : next.pharmacy
    if (q) params.set('q', q)
    if (a) params.set('area', a)
    if (c) params.set('category', c)
    if (p) params.set('pharmacy', p)
    router.push(`/browse?${params.toString()}`)
  }

  return (
    <StorefrontShell initialQuery={query}>
      <Search
        offersFromServer={offers}
        query={query}
        category={category}
        pharmacyFilter={pharmacyFilter}
        area={area}
        onQuery={(value) => go({ q: value })}
        onCategory={(value) => go({ category: value })}
        onPharmacy={(value) => go({ pharmacy: value })}
        onHome={() => router.push('/')}
        onAdd={(medicineId, pharmacyId) => {
          const offer = offers.find((o) => o.medicine.id === medicineId && o.pharmacy.id === pharmacyId)
          if (!offer) return
          const error = cart.add(offer)
          if (error) toast.error(error)
          else toast.success(`Added ${offer.medicine.name} to cart`)
        }}
        onRx={() => router.push('/rx')}
        onResetScope={() => router.push('/browse')}
      />
    </StorefrontShell>
  )
}
