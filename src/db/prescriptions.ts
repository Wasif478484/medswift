import { and, eq, isNull } from 'drizzle-orm'
import { prescriptionDocuments, prescriptions } from './schema'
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

export async function savePrescriptionDocument(
  db: Db,
  id: string,
  contentBase64: string,
  contentType: string,
) {
  await db.insert(prescriptionDocuments).values({ id, content: contentBase64, contentType })
}

export async function getPrescriptionDocument(db: Db, id: string) {
  return db.select().from(prescriptionDocuments).where(eq(prescriptionDocuments.id, id)).then((r) => r[0] ?? null)
}

export async function setPrescriptionOrderId(db: Db, id: string, orderId: number | null) {
  await db.update(prescriptions).set({ orderId }).where(eq(prescriptions.id, id))
}

// Atomic one-to-one link: a second concurrent claim cannot overwrite the first.
export async function linkPrescriptionOrder(db: Db, id: string, orderId: number) {
  const updated = await db
    .update(prescriptions)
    .set({ orderId })
    .where(
      and(
        eq(prescriptions.id, id),
        eq(prescriptions.status, 'approved'),
        isNull(prescriptions.orderId),
      ),
    )
    .returning()
  if (!updated[0]) throw new Error('Prescription is not approved or is already linked')
}

export async function getPrescription(db: Db, id: string) {
  return db.select().from(prescriptions).where(eq(prescriptions.id, id)).then((r) => r[0] ?? null)
}

export async function listPrescriptionsForPharmacy(db: Db, pharmacyId: string, status?: string) {
  // Unassigned prescriptions are not visible to a pharmacy; an admin assigns them.
  const assigned = eq(prescriptions.assignedPharmacyId, pharmacyId)
  if (status) return db.select().from(prescriptions).where(and(assigned, eq(prescriptions.status, status)))
  return db.select().from(prescriptions).where(assigned)
}

export async function assignPrescription(db: Db, id: string, pharmacyId: string) {
  await db.update(prescriptions).set({ assignedPharmacyId: pharmacyId }).where(eq(prescriptions.id, id))
}

export interface PrescriptionReview {
  status: 'approved' | 'rejected'
  notes?: string | null
  alternatives?: string | null
  reviewedBy?: string | null
  rejectionReason?: string | null
  orderId?: number | null
  recommendedItems?: { medicineId: string; qty: number }[] | null
}

export async function setPrescriptionReview(db: Db, id: string, review: PrescriptionReview) {
  // Partial update: `undefined` leaves a field untouched, explicit `null` clears it.
  const set: Record<string, unknown> = {
    status: review.status,
    reviewedAt: new Date(),
  }
  if (review.notes !== undefined) set.notes = review.notes
  if (review.alternatives !== undefined) set.alternatives = review.alternatives
  if (review.reviewedBy !== undefined) set.reviewedBy = review.reviewedBy
  if (review.rejectionReason !== undefined) set.rejectionReason = review.rejectionReason
  if (review.orderId !== undefined) set.orderId = review.orderId
  if (review.recommendedItems !== undefined) set.recommendedItems = review.recommendedItems
  if (review.status === 'approved') set.rejectionReason = null
  await db.update(prescriptions).set(set).where(eq(prescriptions.id, id))
}

