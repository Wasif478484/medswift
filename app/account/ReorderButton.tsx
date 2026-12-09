'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { Offer } from '../../src/data'
import { useCart } from '../providers'

interface ReorderButtonProps {
  lines: { medicineId: string; qty: number }[]
  pharmacyId: string
  pharmacyName: string
}

interface QueuedAdd {
  offer: Offer
  qty: number
}

export default function ReorderButton({ lines, pharmacyId, pharmacyName }: ReorderButtonProps) {
  const { add } = useCart()
  const [queue, setQueue] = useState<QueuedAdd[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Each add() reads the cart from its render closure, so adds are drained one per render.
  useEffect(() => {
    if (queue.length === 0) return
    const [next, ...rest] = queue
    const error = add(next.offer, next.qty)
    if (error) {
      setMessage(error)
      setQueue([])
      return
    }
    setQueue(rest)
  }, [queue, add])

  const reorder = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/offers?pharmacy=${encodeURIComponent(pharmacyId)}&limit=100`)
      if (!res.ok) throw new Error('Could not load live stock')
      const offers = (await res.json()) as Offer[]
      const missing: string[] = []
      const queued: QueuedAdd[] = []
      for (const line of lines) {
        const offer = offers.find((o) => o.medicine.id === line.medicineId && o.qty > 0)
        if (!offer) {
          missing.push(line.medicineId)
          continue
        }
        if (offer.qty < line.qty) missing.push(`${offer.medicine.name} (only ${offer.qty})`)
        queued.push({ offer, qty: Math.min(line.qty, offer.qty) })
      }
      if (missing.length) setMessage(`Not fully available: ${missing.join(', ')}`)
      setQueue(queued)
    } catch {
      setMessage('Could not load live stock')
    } finally {
      setBusy(false)
    }
  }

  const count = lines.reduce((sum, line) => sum + line.qty, 0)

  return (
    <div>
      <button
        type="button"
        className="btn btn-sm"
        onClick={reorder}
        disabled={busy || lines.length === 0}
        aria-label={`Reorder from ${pharmacyName}`}
      >
        Reorder <span className="tabular-nums">{count}</span>
      </button>
      {message ? (
        <p className="section-lead" role="status" style={{ margin: '4px 0 0', color: 'var(--accent)' }}>
          {message}
        </p>
      ) : null}
    </div>
  )
}

const REASONS = [
  ['wrong_brand', 'Wrong brand'],
  ['wrong_medicine', 'Wrong medicine'],
  ['expired', 'Expired medicine'],
  ['damaged_seal', 'Damaged seal'],
] as const

export function QualityReportButton({ orderId, token }: { orderId: number; token?: string | null }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<string>(REASONS[0][0])
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)

  const fieldStyle = { width: '100%' } as const
  const labelStyle = { display: 'grid', gap: 6, fontSize: '0.8125rem', fontWeight: 600 } as const

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setFeedback(null)
    try {
      const form = new FormData()
      form.set('orderId', String(orderId))
      if (token) form.set('token', token)
      form.set('reason', reason)
      form.set('notes', notes)
      if (photo) form.set('photo', photo)
      const res = await fetch('/api/quality-reports', { method: 'POST', body: form })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error ?? 'Could not submit the report')
      setFeedback({ ok: true, text: 'Report submitted. Our team will review it.' })
      setNotes('')
      setPhoto(null)
      setOpen(false)
    } catch (error) {
      setFeedback({ ok: false, text: error instanceof Error ? error.message : 'Could not submit the report' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Report Quality Issue
      </button>
      {open ? (
        <form onSubmit={submit} className="panel" style={{ display: 'grid', gap: 10, marginTop: 10 }}>
          <label style={labelStyle}>
            What was wrong?
            <select
              className="field-input"
              style={fieldStyle}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              {REASONS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            Notes
            <textarea
              className="field-input"
              style={{ ...fieldStyle, minHeight: 72 }}
              maxLength={2000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <label style={labelStyle}>
            Photo (optional)
            <input
              type="file"
              accept="image/*"
              className="field-input"
              style={fieldStyle}
              onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            />
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit report'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
      {feedback ? (
        <p
          className="promo-error"
          role={feedback.ok ? 'status' : 'alert'}
          style={{ margin: '6px 0 0', color: feedback.ok ? 'var(--brand)' : 'var(--accent)' }}
        >
          {feedback.text}
        </p>
      ) : null}
    </div>
  )
}
