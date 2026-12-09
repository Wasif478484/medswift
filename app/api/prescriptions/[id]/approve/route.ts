import { eq } from 'drizzle-orm'
import { getDb } from '../../../../../src/db/client'
import { getPrescription, linkPrescriptionOrder, setPrescriptionReview } from '../../../../../src/db/prescriptions'
import { orders } from '../../../../../src/db/schema'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'
import { createNotification } from '../../../../../src/db/notifications'

const RECOMMENDED_ITEMS_MAX = 20

// Returns the validated list, or an error string.
function parseRecommendedItems(raw: unknown): { medicineId: string; qty: number }[] | null | string {
  if (raw === null) return null
  if (!Array.isArray(raw) || raw.length > RECOMMENDED_ITEMS_MAX) return 'Invalid recommendedItems'
  const items: { medicineId: string; qty: number }[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return 'Invalid recommendedItems'
    const { medicineId, qty } = entry as { medicineId?: unknown; qty?: unknown }
    if (typeof medicineId !== 'string' || !medicineId.trim()) return 'Invalid recommendedItems'
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1 || qty > 999) {
      return 'Invalid recommendedItems'
    }
    items.push({ medicineId: medicineId.trim(), qty })
  }
  return items
}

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
  const recommendedItems =
    body.recommendedItems === undefined ? undefined : parseRecommendedItems(body.recommendedItems)
  if (typeof recommendedItems === 'string') {
    return Response.json({ error: recommendedItems }, { status: 400 })
  }
  await setPrescriptionReview(db, id, {
    status: 'approved',
    notes,
    alternatives,
    reviewedBy: identity.email,
    rejectionReason: null,
    recommendedItems,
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
  if (prescription.customerEmail) {
    await createNotification(db, {
      recipientEmail: prescription.customerEmail,
      title: 'Prescription approved',
      body: `Prescription ${id} was approved. Recommended medicines may be available in your account.`,
      entityId: id,
    }).catch(() => {})
  }
  return Response.json({ ok: true })
}
