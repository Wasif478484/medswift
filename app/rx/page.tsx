'use client'

import { useState } from 'react'
import Link from 'next/link'
import { StorefrontShell } from '../../src/components'

export default function RxPage() {
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setLoading(true)
    setStatus(null)
    try {
      const res = await fetch('/api/prescriptions', { method: 'POST', body: data })
      const json = await res.json().catch(() => ({}))
      setStatus(res.ok ? `Uploaded: ${json.fileName} (${json.status})` : json.error ?? 'Upload failed')
    } catch {
      setStatus('Could not reach the upload service')
    } finally {
      setLoading(false)
    }
  }

  return (
    <StorefrontShell>
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Prescription upload</span>
          <h1 className="display">Upload a prescription</h1>
          <p className="section-lead">
            A licensed pharmacist reviews the file before anything is dispensed.
            JPG, PNG, WebP or PDF, up to 10 MB. Documents are private and served only to you or your reviewing pharmacy.
          </p>
          <form onSubmit={submit} style={{ maxWidth: 420, display: 'grid', gap: 12, marginTop: 20 }}>
            <label>
              Prescription file
              <input type="file" name="file" accept="image/*,.pdf" required />
            </label>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Uploading…' : 'Upload'}
            </button>
            <p className="section-lead" aria-live="polite">{status}</p>
          </form>
          <p className="section-lead" style={{ marginTop: 16 }}>
            <Link href="/account" className="text-link">Track your prescription review in your account</Link>
          </p>
        </div>
      </section>
    </StorefrontShell>
  )
}
