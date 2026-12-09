import { getDb } from '../../../../../src/db/client'
import { getPrescription, setPrescriptionReview } from '../../../../../src/db/prescriptions'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { createNotification } from '../../../../../src/db/notifications'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await requireApiRole(request, 'pharmacy', 'admin')
  if (!identity) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) return Response.json({ error: 'Not found' }, { status: 404 })
  if (identity.role === 'pharmacy' && prescription.assignedPharmacyId !== identity.pharmacyId) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (prescription.status !== 'pending') return Response.json({ error: 'Not pending' }, { status: 400 })

  const body = await request.json().catch(() => ({}))
  const notes = body.notes === undefined ? undefined : (body.notes ?? null)
  const rejectionReason =
    typeof body.rejectionReason === 'string' ? body.rejectionReason
      : typeof body.reason === 'string' ? body.reason
        : notes ?? null
  await setPrescriptionReview(db, id, {
    status: 'rejected',
    notes,
    reviewedBy: identity.email,
    rejectionReason,
  })
  await logAudit(db, {
    actorEmail: identity.email,
    actorRole: identity.role,
    action: 'prescriptionRejected',
    entityType: 'prescription',
    entityId: id,
    metadata: { reason: rejectionReason },
  })
  if (prescription.customerEmail) {
    await createNotification(db, {
      recipientEmail: prescription.customerEmail,
      title: 'Prescription needs attention',
      body: 'A pharmacist reviewed your prescription and could not approve it. Open your account for the reason or to upload a new document.',
      entityId: id,
    }).catch(() => {})
  }
  return Response.json({ ok: true })
}
