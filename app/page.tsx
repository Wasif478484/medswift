'use client'

import { useEffect, useState } from 'react'
import { Home } from '../src/screens/Home'
import { Footer, SiteHeader } from '../src/components'
import { Icon } from '../src/icons'
import type { AreaId } from '../src/data'

export default function Page() {
  const [area, setArea] = useState<AreaId>('gulshan')
  const [dark, setDark] = useState(false)

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark')
  }, [])

  const toggleTheme = () => {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    localStorage.setItem('medswift-theme', next ? 'dark' : 'light')
  }

  const noop = () => {}

  return (
    <div className="app">
      <SiteHeader
        area={area}
        onArea={setArea}
        cartCount={0}
        onHome={() => window.scrollTo(0, 0)}
        onSearch={noop}
        onHow={noop}
        onRx={noop}
        onPortal={noop}
        onCart={noop}
      />
      <main className="page">
        <Home
          area={area}
          onArea={setArea}
          onSearch={noop}
          onRx={noop}
          onPortal={noop}
          onRider={noop}
          onAdd={noop}
        />
        <Footer
          onSearch={noop}
          onRx={noop}
          onHow={noop}
          onPortal={noop}
          onRider={noop}
          onAdmin={noop}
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
