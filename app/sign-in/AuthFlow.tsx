'use client'

import { useState } from 'react'
import Link from 'next/link'
import { signIn } from 'next-auth/react'
import { Footer } from '../../src/components'
import { Icon, Logo } from '../../src/icons'
import { setAuthIntent } from './actions'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 11v3h4.1c-.4 1.2-1.5 2-3.1 2-1.9 0-3.4-1.5-3.4-3.4s1.5-3.4 3.4-3.4c1 0 1.8.4 2.4 1l2.3-2.3C16.3 5.9 14.4 5 12 5c-3.9 0-7 3.1-7 7s3.1 7 7 7c4 0 6.7-2.8 6.7-6.8 0-.5-.1-.9-.2-1.2H12z"
      />
    </svg>
  )
}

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
    <div className="app auth-app">
      <main className="page auth-page">
        <div className="auth-shell">
          <Link href="/" className="auth-back-link">
            <Icon name="arrow-left" size={16} />
            Back to store
          </Link>

          <section className="auth-card" aria-labelledby="auth-title">
            <Link href="/" className="auth-logo" aria-label="MedSwift home">
              <Logo />
            </Link>
            <span className="eyebrow">Account</span>
            <h1 id="auth-title" className="display">
              {step === 1 ? 'How will you use MedSwift?' : mode === 'sign-up' ? 'Create your account' : 'Sign in'}
            </h1>
            <p className="section-lead">
              {step === 1
                ? 'Choose your role first.'
                : 'Continue with Google or a magic link. No password needed.'}
            </p>

            {step === 1 ? (
              <div className="auth-role-grid">
                {roles.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="auth-role-button"
                    disabled={loading}
                    onClick={() => chooseRole(item.id)}
                  >
                    <strong>{item.label}</strong>
                    <span>{item.hint}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="auth-panel">
                {role && (
                  <p className="auth-role-note">
                    Continuing as <strong>{roles.find((item) => item.id === role)?.label ?? 'Customer'}</strong>{' '}
                    <button type="button" className="text-link" onClick={() => setStep(1)}>Change</button>
                  </p>
                )}

                <div className="auth-account-links">
                  <strong>{mode === 'sign-up' ? 'Sign up' : 'Sign in'}</strong>
                  <Link href={mode === 'sign-up' ? '/sign-in' : '/sign-up'} className="text-link">
                    {mode === 'sign-up' ? 'I already have an account' : 'Create an account'}
                  </Link>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-block auth-google-btn"
                  disabled={!googleEnabled || loading}
                  onClick={() => signIn('google', { callbackUrl: '/portal' })}
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
                {!googleEnabled && <p className="auth-note">Google sign-in is not configured in this environment.</p>}

                <form className="auth-form" onSubmit={magicLink}>
                  <label htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    className="auth-input"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                  <button type="submit" className="btn btn-ghost btn-block" disabled={!emailEnabled || loading}>
                    {loading ? 'Sending…' : 'Email magic link'}
                  </button>
                  {!emailEnabled && <p className="auth-note">Email sign-in is not configured in this environment.</p>}
                </form>

                {sent && <p className="auth-note" role="status">Magic link sent. Check your inbox.</p>}
                {error && <p className="auth-error" role="alert">{error}</p>}
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
