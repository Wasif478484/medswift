'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from '../../src/screens/Search'
import { SiteHeader } from '../../src/components'
import { Icon } from '../../src/icons'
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
  const [cartCount, setCartCount] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2500)
    return () => window.clearTimeout(timer)
  }, [toast])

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
        cartCount={cartCount}
        onHome={() => router.push('/')}
        onSearch={() => router.push('/browse')}
        onHow={() => router.push('/')}
        onRx={() => router.push('/browse')}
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
          onAdd={() => {
            setCartCount((count) => count + 1)
            setToast('Added to basket (demo)')
          }}
          onRx={() => router.push('/browse')}
          onCart={() => {}}
          onResetScope={() => router.push('/browse')}
        />
      </main>
      {toast && (
        <div className="toast toast--ok" role="status" aria-live="polite">
          <span className="toast-icon">
            <Icon name="check" size={15} />
          </span>
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
