'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Offer } from '../../src/data'
import { formatPKR } from '../../src/data'
import { useCart } from '../providers'

export default function RxConvert({ prescriptionId, offers }: { prescriptionId: string; offers: Offer[] }) {
  const router = useRouter()
  const cart = useCart()

  // Live stock only; single-pharmacy is enforced by the cart.
  const live = useMemo(() => offers.filter((o) => o.qty > 0), [offers])
  const pharmacies = useMemo(() => {
    const seen = new Map<string, string>()
    for (const o of live) if (!seen.has(o.pharmacy.id)) seen.set(o.pharmacy.id, o.pharmacy.name)
    return [...seen.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [live])

  const [pharmacyId, setPharmacyId] = useState(pharmacies[0]?.id ?? '')
  const [medicineId, setMedicineId] = useState('')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState<string | null>(null)

  const pharmacyOffers = live.filter((o) => o.pharmacy.id === pharmacyId)
  const offer = pharmacyOffers.find((o) => o.medicine.id === medicineId) ?? null
  const max = offer?.qty ?? 1
  const clampedQty = Math.min(Math.max(1, Math.floor(Number(qty) || 1)), max)

  const pickPharmacy = (id: string) => { setPharmacyId(id); setMedicineId(''); setQty(1); setError(null) }
  const pickMedicine = (id: string) => { setMedicineId(id); setQty(1); setError(null) }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!offer || clampedQty > offer.qty) {
      setError('Insufficient stock for that quantity.')
      return
    }
    const err = cart.add(offer, clampedQty, prescriptionId)
    if (err) { setError(err); return }
    setError(null)
    router.push('/checkout')
  }

  if (live.length === 0) return <p className="panel-sub">No live stock available right now.</p>

  return (
    <form onSubmit={submit} style={{ display: 'grid', gap: 8, maxWidth: 320, marginTop: 8 }}>
      <label>
        Pharmacy
        <select
          name="pharmacy"
          className="field-input"
          value={pharmacyId}
          onChange={(e) => pickPharmacy(e.target.value)}
        >
          {pharmacies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>
        Medicine
        <select
          name="medicine"
          className="field-input"
          value={medicineId}
          onChange={(e) => pickMedicine(e.target.value)}
        >
          <option value="" disabled>Choose a medicine</option>
          {pharmacyOffers.map((o) => (
            <option key={o.medicine.id} value={o.medicine.id}>
              {o.medicine.name} · {o.medicine.strength} · {formatPKR(o.price)} · {o.qty} in stock
            </option>
          ))}
        </select>
      </label>
      <label>
        Quantity
        <input
          name="qty"
          type="number"
          className="field-input"
          min={1}
          max={max}
          step={1}
          value={clampedQty}
          style={{ fontVariantNumeric: 'tabular-nums' }}
          onChange={(e) => setQty(Math.min(Math.max(1, Math.floor(Number(e.target.value) || 1)), max))}
        />
      </label>
      {offer ? (
        <p className="panel-sub" style={{ fontVariantNumeric: 'tabular-nums', margin: 0 }}>
          {clampedQty} × {offer.medicine.name} · {formatPKR(offer.price * clampedQty)}
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-primary btn-sm"
        disabled={!offer || clampedQty > offer.qty || clampedQty < 1}
      >
        Add to order
      </button>
      {error ? <p className="section-lead" style={{ color: 'var(--accent)', margin: 0 }}>{error}</p> : null}
    </form>
  )
}
