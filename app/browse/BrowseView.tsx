'use client'

import { useRouter } from 'next/navigation'
import { Search } from '../../src/screens/Search'
import { SiteHeader } from '../../src/components'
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
    <div className="app">
      <SiteHeader
        area={area}
        onArea={(value) => go({ area: value })}
        cartCount={0}
        onHome={() => router.push('/')}
        onSearch={() => router.push('/browse')}
        onHow={() => router.push('/')}
        onRx={() => {}}
        onPortal={() => {}}
        onCart={() => {}}
      />
      <main className="page">
        <Search
          offersFromServer={offers}
          query={query}
          category={category}
          pharmacyFilter={pharmacyFilter}
          area={area}
          onArea={(value) => go({ area: value })}
          onQuery={(value) => go({ q: value })}
          onCategory={(value) => go({ category: value })}
          onPharmacy={(value) => go({ pharmacy: value })}
          onHome={() => router.push('/')}
          onAdd={() => {}}
          onRx={() => {}}
          onCart={() => {}}
          onResetScope={() => router.push('/browse')}
        />
      </main>
    </div>
  )
}
