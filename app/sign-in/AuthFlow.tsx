'use client'

import { useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { setAuthIntent } from './actions'

const roles = [
  { id: 'customer', label: 'Customer', hint: 'Order medicines and track deliveries' },
  { id: 'pharmacy', label: 'Pharmacy Owner', hint: 'Manage your pharmacy and inventory' },
  { id: 'rider', label: 'Rider', hint: 'Deliver orders in your area' },
] as const

export default function AuthFlow({
  mode,
  googleEnabled,
  emailEnabled,
}: {
  mode: 'sign-in' | 'sign-up'
  googleEnabled: boolean
  emailEnabled: boolean
}) {
  const [step, setStep] = useState<1 | 2>(1)
  const [role, setRole] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const chooseRole = async (next: string) => {
    setError(null)
    setLoading(true)
    try {
      await setAuthIntent(next)
      setRole(next)
      setStep(2)
    } catch {
      setError('Could not start sign-in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const magicLink = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await signIn('resend', { email, callbackUrl: '/portal', redirect: false })
      if (result?.error) setError('Could not send the magic link.')
      else setSent(true)
    } catch {
      setError('Could not send the magic link.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Account</span>
          <h1 className="display">{step === 1 ? 'How will you use MedSwift?' : mode === 'sign-up' ? 'Create your account' : 'Sign in'}</h1>
          <p className="section-lead">
            {step === 1
              ? 'Choose your role first. Admin accounts are never self-service.'
              : 'Continue with Google or a magic link. No password needed.'}
          </p>

          {step === 1 ? (
            <div className="kpi-grid" style={{ maxWidth: 640, marginTop: 24 }}>
              {roles.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="btn btn-primary"
                  disabled={loading}
                  onClick={() => chooseRole(item.id)}
                >
                  {item.label} — {item.hint}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ maxWidth: 420, marginTop: 24 }}>
              {role && (
                <p className="section-lead">
                  Continuing as <strong>{roles.find((item) => item.id === role)?.label ?? 'Customer'}</strong>{' '}
                  <button type="button" className="text-link" onClick={() => setStep(1)}>Change</button>
                </p>
              )}

              <div className="filter-block" style={{ marginTop: 12 }}>
                <div className="filter-label">
                  <strong>{mode === 'sign-up' ? 'Sign up' : 'Sign in'}</strong>
                  <Link href={mode === 'sign-up' ? '/sign-in' : '/sign-up'} className="text-link" style={{ marginLeft: 12 }}>
                    {mode === 'sign-up' ? 'I already have an account' : 'Create an account'}
                  </Link>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: 12 }}
                  disabled={!googleEnabled || loading}
                  onClick={() => signIn('google', { callbackUrl: '/portal' })}
                >
                  Continue with Google
                </button>
                {!googleEnabled && <p className="section-lead">Google sign-in is not configured in this environment.</p>}

                <form onSubmit={magicLink} style={{ display: 'grid', gap: 10, marginTop: 16 }}>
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
                  <button type="submit" className="btn btn-ghost" disabled={!emailEnabled || loading}>
                    {loading ? 'Sending…' : 'Email magic link'}
                  </button>
                  {!emailEnabled && <p className="section-lead">Email sign-in is not configured in this environment.</p>}
                </form>

                {sent && <p className="section-lead" role="status">Magic link sent. Check your inbox.</p>}
                {error && <p className="section-lead" role="alert">{error}</p>}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
