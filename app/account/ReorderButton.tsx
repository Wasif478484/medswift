'use client'

import { useEffect, useState } from 'react'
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
