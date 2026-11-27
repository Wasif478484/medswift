'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'

export default function SignInPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const result = await signIn('resend', { email, redirect: false })
    if (result?.error) setError(result.error)
    else setSent(true)
  }

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Staff access</span>
          <h1 className="display">Sign in to MedSwift</h1>
          <p className="section-lead">
            Enter an email on the staff allowlist. In development the magic link
            is printed to the terminal instead of being emailed.
          </p>
          {sent ? (
            <p className="section-lead">Magic link sent. Check your inbox or terminal.</p>
          ) : (
            <form onSubmit={submit} className="sys-controls" style={{ maxWidth: 420 }}>
              <label>
                <span className="filter-label">
                  <strong>Email</strong>
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-label="Staff email"
                />
              </label>
              <button type="submit" className="btn btn-primary">
                Send magic link
              </button>
              {error && <p className="section-lead">{error}</p>}
            </form>
          )}
        </div>
      </section>
    </main>
  )
}
