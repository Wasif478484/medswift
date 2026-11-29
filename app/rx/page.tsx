'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function RxPage() {
  const [status, setStatus] = useState<string | null>(null)

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const res = await fetch('/api/prescriptions', { method: 'POST', body: data })
    const json = await res.json()
    setStatus(res.ok ? `Uploaded: ${json.fileName} (${json.status})` : json.error)
  }

  return (
    <main className="page">
      <section className="system-page">
        <div className="wrap">
          <span className="eyebrow">Prescription upload</span>
          <h1 className="display">Upload a prescription</h1>
          <p className="section-lead">
            A licensed pharmacist reviews the file before anything is dispensed.
            JPG, PNG, WebP or PDF, up to 10 MB.
          </p>
          <form onSubmit={submit} style={{ maxWidth: 420, display: 'grid', gap: 12 }}>
            <input type="file" name="file" accept="image/*,.pdf" required />
            <button type="submit" className="btn btn-primary">
              Upload
            </button>
            {status && <p className="section-lead">{status}</p>}
          </form>
          <p className="section-lead" style={{ marginTop: 16 }}>
            <Link href="/account" className="text-link">Track your prescription review in your account</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
