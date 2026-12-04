'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { getPrescription, setPrescriptionReview } from '../../src/db/prescriptions'
import { assertRole } from '../../src/auth-guards'
import { logAudit } from '../../src/db/audit'

function revalidateRx() {
  revalidatePath('/pharmacy')
  revalidatePath('/account')
  revalidatePath('/rx')
}

async function scopedPending(id: string) {
  const { session, role, identity } = await assertRole('pharmacy', 'admin')
  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) throw new Error('Not found')
  if (role === 'pharmacy' && prescription.assignedPharmacyId !== identity?.pharmacyId) throw new Error('Forbidden')
  if (prescription.status !== 'pending') throw new Error('Not pending')
  return { session, role, db }
}

export async function approvePrescription(id: string, notes?: string, alternatives?: string) {
  const { session, role, db } = await scopedPending(id)
  await setPrescriptionReview(db, id, {
    status: 'approved',
    notes: notes === undefined ? undefined : (notes.trim() || null),
    alternatives: alternatives === undefined ? undefined : (alternatives.trim() || null),
    reviewedBy: session.user.email ?? null,
    rejectionReason: null,
  })
  await logAudit(db, {
    actorEmail: session.user.email ?? null,
    actorRole: role,
    action: 'prescriptionApproved',
    entityType: 'prescription',
    entityId: id,
  })
  revalidateRx()
}

export async function rejectPrescription(id: string, notes?: string) {
  const { session, role, db } = await scopedPending(id)
  await setPrescriptionReview(db, id, {
    status: 'rejected',
    notes: notes === undefined ? undefined : (notes.trim() || null),
    reviewedBy: session.user.email ?? null,
    rejectionReason: notes?.trim() || 'Rejected',
  })
  await logAudit(db, {
    actorEmail: session.user.email ?? null,
    actorRole: role,
    action: 'prescriptionRejected',
    entityType: 'prescription',
    entityId: id,
  })
  revalidateRx()
}

