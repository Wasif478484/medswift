import { eq } from 'drizzle-orm'
import { prescriptions } from './schema'
import type { Db } from './types'

export async function listPrescriptions(db: Db, status?: string) {
  if (status) return db.select().from(prescriptions).where(eq(prescriptions.status, status))
  return db.select().from(prescriptions)
}

export async function listCustomerPrescriptions(db: Db, email: string) {
  return db.select().from(prescriptions).where(eq(prescriptions.customerEmail, email))
}

export async function createPrescription(
  db: Db,
  id: string,
  fileName: string,
  url: string,
  customerEmail?: string | null,
) {
  await db
    .insert(prescriptions)
    .values({ id, fileName, url, status: 'pending', customerEmail: customerEmail ?? null })
  return db.select().from(prescriptions).where(eq(prescriptions.id, id)).then((r) => r[0])
}

export async function setPrescriptionStatus(
  db: Db,
  id: string,
  status: string,
  notes?: string | null,
  alternatives?: string | null,
  orderId?: number | null,
) {
  // Partial update: `undefined` leaves a field untouched, explicit `null` clears it.
  const set: {
    status: string
    notes?: string | null
    alternatives?: string | null
    orderId?: number | null
  } = { status }
  if (notes !== undefined) set.notes = notes
  if (alternatives !== undefined) set.alternatives = alternatives
  if (orderId !== undefined) set.orderId = orderId
  await db.update(prescriptions).set(set).where(eq(prescriptions.id, id))
}

export async function setPrescriptionOrderId(db: Db, id: string, orderId: number | null) {
  await db.update(prescriptions).set({ orderId }).where(eq(prescriptions.id, id))
}
