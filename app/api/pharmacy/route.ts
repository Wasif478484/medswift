import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../src/db/client'
import { getOrder, listOrdersForPharmacy, pharmacyAction } from '../../../src/db/orders'
import { getPrescription, listPrescriptionsForPharmacy, setPrescriptionReview, setPrescriptionStatus } from '../../../src/db/prescriptions'

import { requireApiRole } from '../../../src/auth-guards'
import { pharmacies, stockEntries } from '../../../src/db/schema'

const PRESCRIPTION_STATUSES = ['pending', 'approved', 'rejected', 'changesRequested'] as const

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'pharmacy')
  if (!identity?.pharmacyId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = await getDb()
  const [orders, prescriptions, stock, store] = await Promise.all([
    listOrdersForPharmacy(db, identity.pharmacyId),
    listPrescriptionsForPharmacy(db, identity.pharmacyId),
    db.select().from(stockEntries).where(eq(stockEntries.pharmacyId, identity.pharmacyId)),
    db.select().from(pharmacies).where(eq(pharmacies.id, identity.pharmacyId)),
  ])
  return NextResponse.json({ orders, prescriptions, stock, store: store[0] ?? null })
}

export async function POST(request: Request) {
  const identity = await requireApiRole(request, 'pharmacy')
  if (!identity?.pharmacyId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const db = await getDb()
  if (body.type === 'order') {
    const orderId = Number(body.orderId)
    // Ownership must be checked BEFORE mutating; a reject re-routes the order afterwards.
    const existing = await getOrder(db, orderId)
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (existing.pharmacy?.id !== identity.pharmacyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (!['accept', 'reject', 'ready', 'complete'].includes(String(body.action))) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
    const opts = {
      rejectionReason: body.rejectionReason == null ? undefined : String(body.rejectionReason),
      batchNumber: body.batchNumber == null ? undefined : String(body.batchNumber),
      packingPhotoUrl: body.packingPhotoUrl == null ? undefined : String(body.packingPhotoUrl),
    }
    const order = await pharmacyAction(db, orderId, body.action, opts)
    if (!order) return NextResponse.json({ error: 'Illegal transition' }, { status: 400 })
    return NextResponse.json(order)
  }
  if (body.type === 'prescription') {
    const status = String(body.status ?? '')
    if (!(PRESCRIPTION_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }
    const rxId = String(body.id)
    const prescription = await getPrescription(db, rxId)
    if (!prescription) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (prescription.assignedPharmacyId !== identity.pharmacyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if ((status === 'approved' || status === 'rejected') && prescription.status !== 'pending') {
      return NextResponse.json({ error: 'Not pending' }, { status: 400 })
    }
    if (status === 'approved' || status === 'rejected') {
      await setPrescriptionReview(db, rxId, {
        status,
        reviewedBy: identity.email,
        rejectionReason: status === 'rejected' ? 'Rejected via pharmacy portal' : null,
      })
    } else {
      await setPrescriptionStatus(db, rxId, status)
    }
    return NextResponse.json({ ok: true })
  }
  if (body.type === 'stock') {
    const qty = Math.floor(Number(body.qty))
    const price = Math.floor(Number(body.price))
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: 'Invalid stock values' }, { status: 400 })
    }
    await db
      .update(stockEntries)
      .set({ qty, price })
      .where(and(eq(stockEntries.pharmacyId, identity.pharmacyId), eq(stockEntries.medicineId, String(body.medicineId))))
    return NextResponse.json({ ok: true })
  }
  if (body.type === 'store') {
    await db.update(pharmacies).set({ open: Boolean(body.open) }).where(eq(pharmacies.id, identity.pharmacyId))
    return NextResponse.json({ ok: true })
  }
  return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
}

