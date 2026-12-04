'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'

export default function SignInPage() {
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

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Sign in</span>
          <h1 className="display">Sign in to MedSwift</h1>
          <p className="section-lead">
            Use any email for a customer account, or your staff email for a
            pharmacy, rider or admin portal. We send a magic link; no password
            needed.
          </p>
          {sent ? (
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
        </div>
      </section>
    </main>
  )
}
