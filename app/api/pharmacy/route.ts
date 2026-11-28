import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../../src/db/client'
import { listOrdersForPharmacy, pharmacyAction } from '../../../src/db/orders'
import { listPrescriptions } from '../../../src/db/prescriptions'
import { setPrescriptionStatus } from '../../../src/db/prescriptions'
import { requireApiRole } from '../../../src/auth-guards'
import { pharmacies, stockEntries } from '../../../src/db/schema'

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'pharmacy')
  if (!identity?.pharmacyId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = await getDb()
  const [orders, prescriptions, stock, store] = await Promise.all([
    listOrdersForPharmacy(db, identity.pharmacyId),
    listPrescriptions(db),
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
    const order = await pharmacyAction(db, Number(body.orderId), body.action)
    if (order && order.pharmacy?.id !== identity.pharmacyId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.json(order)
  }
  if (body.type === 'prescription') {
    await setPrescriptionStatus(db, String(body.id), body.status)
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
