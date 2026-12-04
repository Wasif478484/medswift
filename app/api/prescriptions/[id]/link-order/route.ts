import { eq } from 'drizzle-orm'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { getDb } from '../../../../../src/db/client'
import { getPrescription, linkPrescriptionOrder } from '../../../../../src/db/prescriptions'
import { orders } from '../../../../../src/db/schema'
import { requireApiRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Staff path is live-checked and pharmacy-scoped; riders never qualify.
  const staff = await requireApiRole(request, 'pharmacy', 'admin')
  const session = await auth().catch(() => null)
  const claims = await claimsFromRequest(request).catch(() => null)
  const callerEmail = staff?.email ?? session?.user?.email ?? claims?.email ?? null
  if (!callerEmail) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const orderId =
    typeof body?.orderId === 'number' ? body.orderId
      : typeof body?.orderId === 'string' && body.orderId.trim() !== '' ? Number(body.orderId)
        : NaN
  if (!Number.isInteger(orderId)) return Response.json({ error: 'Invalid orderId' }, { status: 400 })

  const db = await getDb()
  const prescription = await getPrescription(db, id)
  if (!prescription) return Response.json({ error: 'Prescription not found' }, { status: 404 })
  if (staff) {
    if (staff.role === 'pharmacy' && prescription.assignedPharmacyId !== staff.pharmacyId) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }
  } else if (prescription.customerEmail !== callerEmail) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  if (prescription.status !== 'approved') return Response.json({ error: 'Prescription not approved' }, { status: 400 })
  if (prescription.orderId !== null) return Response.json({ error: 'Prescription already linked' }, { status: 400 })

  const order = await db.select().from(orders).where(eq(orders.id, orderId)).then((r) => r[0])
  if (!order) return Response.json({ error: 'Order not found' }, { status: 404 })
  if (staff?.role === 'pharmacy' && order.pharmacyId !== staff.pharmacyId) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  // Never allow linking to another customer's order; guest (null-email) orders are unclaimable here.
  if (!staff && order.customerEmail !== callerEmail) return Response.json({ error: 'Forbidden' }, { status: 403 })

  try {
    await linkPrescriptionOrder(db, id, orderId)
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 })
  }
  await logAudit(db, {
    actorEmail: callerEmail,
    actorRole: staff?.role ?? null,
    action: 'prescriptionOrderLinked',
    entityType: 'prescription',
    entityId: id,
    metadata: { orderId },
  })
  return Response.json({ ok: true })
}
