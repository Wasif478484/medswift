'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { getPrescription, setPrescriptionReview } from '../../src/db/prescriptions'
import { assertRole } from '../../src/auth-guards'
import { logAudit } from '../../src/db/audit'
import { createNotification } from '../../src/db/notifications'

function revalidateRx() {
  revalidatePath('/pharmacy')
  revalidatePath('/account')
  revalidatePath('/rx')
}

export async function approvePrescriptionWithCart(
  id: string,
  notes: string | undefined,
  alternatives: string | undefined,
  items: { medicineId: string; qty: number }[],
) {
  const { session, role, identity } = await assertRole('pharmacy', 'admin')
  // Server Actions are a trust boundary: the client can send anything.
  if (
    items.length > 20 ||
    items.some(
      (item) =>
        typeof item.medicineId !== 'string' ||
        !item.medicineId.trim() ||
        !Number.isInteger(item.qty) ||
        item.qty < 1 ||
        item.qty > 999,
    )
  ) {
    throw new Error('Invalid recommended items')
  }
  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) throw new Error('Not found')
  if (role === 'pharmacy' && prescription.assignedPharmacyId !== identity?.pharmacyId) {
    throw new Error('Forbidden')
  }
  if (prescription.status !== 'pending') throw new Error('Not pending')

  const recommendedItems = items.length
    ? items.map((item) => ({ medicineId: item.medicineId.trim(), qty: item.qty }))
    : null
  await setPrescriptionReview(db, id, {
    status: 'approved',
    notes: notes === undefined ? undefined : (notes.trim() || null),
    alternatives: alternatives === undefined ? undefined : (alternatives.trim() || null),
    reviewedBy: session.user.email ?? null,
    rejectionReason: null,
    recommendedItems,
  })
  await logAudit(db, {
    actorEmail: session.user.email ?? null,
    actorRole: role,
    action: 'prescriptionApproved',
    entityType: 'prescription',
    entityId: id,
  })
  if (prescription.customerEmail) {
    await createNotification(db, {
      recipientEmail: prescription.customerEmail,
      title: 'Prescription approved',
      body: `Prescription ${id} was approved. Recommended medicines may be available in your account.`,
      entityId: id,
    }).catch(() => {})
  }
  revalidateRx()
}
