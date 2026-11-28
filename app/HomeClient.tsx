'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Home } from '../src/screens/Home'
import { Footer, SiteHeader } from '../src/components'
import { Icon } from '../src/icons'
import { useCart } from './providers'
import type { SearchParams } from '../src/types'
import type { AreaId, Offer } from '../src/data'

function searchUrl(params: SearchParams) {
  const q = new URLSearchParams()
  if (params.query) q.set('q', params.query)
  if (params.category) q.set('category', params.category)
  if (params.pharmacyId) q.set('pharmacy', params.pharmacyId)
  const suffix = q.toString()
  return suffix ? `/browse?${suffix}` : '/browse'
}

export function HomeClient({ offers }: { offers: Offer[] }) {
  const [area, setArea] = useState<AreaId>('gulshan')
  const [dark, setDark] = useState(false)
  const router = useRouter()
  const cart = useCart()

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark')
  }, [])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    localStorage.setItem('medswift-theme', next ? 'dark' : 'light')
  }

  return (
    <div className="app">
      <SiteHeader
        area={area}
        onArea={setArea}
        cartCount={cart.count}
        onHome={() => router.push('/')}
        onSearch={() => router.push('/browse')}
        onHow={() => document.getElementById('how')?.scrollIntoView({ block: 'start' })}
        onRx={() => router.push('/rx')}
        onPortal={() => router.push('/sign-in')}
        onCart={() => router.push('/cart')}
        onAccount={() => router.push('/account')}
      />
      <main className="page">
        <Home
          area={area}
          offersFromServer={offers}
          onSearch={(params) => router.push(searchUrl(params))}
          onRx={() => router.push('/rx')}
          onPortal={() => router.push('/sign-in')}
          onRider={() => router.push('/sign-in')}
          onAdd={(medicineId, pharmacyId) => {
            const offer = offers.find((o) => o.medicine.id === medicineId && o.pharmacy.id === pharmacyId)
            if (offer) cart.add(offer)
          }}
        />
        <Footer
          onSearch={() => router.push('/browse')}
          onRx={() => router.push('/rx')}
          onHow={() => document.getElementById('how')?.scrollIntoView({ block: 'start' })}
          onPortal={() => router.push('/sign-in')}
          onRider={() => router.push('/sign-in')}
          onAdmin={() => router.push('/sign-in')}
        />
      </main>
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-pressed={dark}
        aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}
      >
        <Icon name={dark ? 'sun' : 'moon'} size={16} />
        <span>{dark ? 'Light' : 'Dark'} mode</span>
      </button>
    </div>
  )
}
