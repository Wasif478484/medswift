'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { DEMO_EMAILS } from '../../src/demo'

const demoRoles: { role: string; email: string; hint: string; home: string }[] = [
  { role: 'Customer', email: DEMO_EMAILS.customer, hint: 'Browse, order and track', home: '/account' },
  { role: 'Pharmacy', email: DEMO_EMAILS.pharmacy, hint: 'Inventory and orders', home: '/pharmacy' },
  { role: 'Rider', email: DEMO_EMAILS.rider, hint: 'Delivery jobs', home: '/rider' },
  { role: 'Admin', email: DEMO_EMAILS.admin, hint: 'Network operations', home: '/admin' },
]

export default function SignInView({ demo }: { demo: boolean }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await signIn('resend', { email, redirect: false })
      if (result?.error) setError(result.error)
      else setSent(true)
    } catch {
      setError('Could not send the magic link')
    } finally {
      setLoading(false)
    }
  }

  const demoSignIn = async (demoEmail: string, home: string) => {
    setError(null)
    setLoading(true)
    try {
      const result = await signIn('demo', { email: demoEmail, redirect: false })
      if (result?.error) setError(result.error)
      else window.location.assign(home)
    } catch {
      setError('Could not start the demo session')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Sign in</span>
          <h1 className="display">{demo ? 'Demo sign in' : 'Sign in to MedSwift'}</h1>
          {demo && (
            <p className="section-lead">
              Demo mode: one click per role. No real email or payment is used.
            </p>
          )}
          {!demo && (
            <p className="section-lead">
              Use any email for a customer account, or your staff email for a
              pharmacy, rider or admin portal. We send a magic link; no password
              needed.
            </p>
          )}

          {demo ? (
            <div className="kpi-grid" style={{ maxWidth: 640, marginTop: 24 }}>
              {demoRoles.map((role) => (
                <button
                  key={role.role}
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={() => demoSignIn(role.email, role.home)}
                >
                  {role.role} — {role.hint}
                </button>
              ))}
            </div>
          ) : sent ? (
            <p className="section-lead" role="status">Magic link sent. Check your inbox or terminal.</p>
          ) : (
            <form onSubmit={submit} className="sys-controls" style={{ maxWidth: 420 }}>
              <label>
                <span className="filter-label"><strong>Email</strong></span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-label="Email"
                />
              </label>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Sending…' : 'Send magic link'}
              </button>
              {error && <p className="section-lead" role="alert">{error}</p>}
            </form>
          )}
          {demo && error && <p className="section-lead" role="alert">{error}</p>}
        </div>
      </section>
    </main>
  )
}
