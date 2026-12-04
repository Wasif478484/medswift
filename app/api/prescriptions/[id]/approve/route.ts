import { eq } from 'drizzle-orm'
import { getDb } from '../../../../../src/db/client'
import { getPrescription, linkPrescriptionOrder, setPrescriptionReview } from '../../../../../src/db/prescriptions'
import { orders } from '../../../../../src/db/schema'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await requireApiRole(request, 'pharmacy', 'admin')
  if (!identity) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) return Response.json({ error: 'Not found' }, { status: 404 })
  // A pharmacy can only review prescriptions assigned to it; admins are scoped by role.
  if (identity.role === 'pharmacy' && prescription.assignedPharmacyId !== identity.pharmacyId) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (prescription.status !== 'pending') return Response.json({ error: 'Not pending' }, { status: 400 })

  const body = await request.json().catch(() => ({}))
  const notes = body.notes === undefined ? undefined : (body.notes ?? null)
  const alternatives = body.alternatives === undefined ? undefined : (body.alternatives ?? null)
  await setPrescriptionReview(db, id, {
    status: 'approved',
    notes,
    alternatives,
    reviewedBy: identity.email,
    rejectionReason: null,
  })
  // Backwards-compatible optional orderId, but only through the validated, atomic link path.
  if (Number.isInteger(body.orderId)) {
    const order = await db.select().from(orders).where(eq(orders.id, body.orderId)).then((r) => r[0])
    if (!order) return Response.json({ error: 'Order not found' }, { status: 404 })
    if (identity.role === 'pharmacy' && order.pharmacyId !== identity.pharmacyId) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }
    try {
      await linkPrescriptionOrder(db, id, body.orderId)
    } catch (err) {
      return Response.json({ error: (err as Error).message }, { status: 400 })
    }
  }
  await logAudit(db, {
    actorEmail: identity.email,
    actorRole: identity.role,
    action: 'prescriptionApproved',
    entityType: 'prescription',
    entityId: id,
  })
  return Response.json({ ok: true })
}
