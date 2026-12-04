import { eq } from 'drizzle-orm'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { getDb } from '../../../../../src/db/client'
import { getPrescription, setPrescriptionOrderId } from '../../../../../src/db/prescriptions'
import { orders } from '../../../../../src/db/schema'
import { isStaffRole } from '../../../../../src/auth-guards'
import { logAudit } from '../../../../../src/db/audit'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth().catch(() => null)
  const claims = await claimsFromRequest(request).catch(() => null)
  const callerEmail = session?.user?.email ?? claims?.email ?? null
  if (!callerEmail) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const role = session?.user?.role ?? claims?.role ?? null
  const staff = isStaffRole(role)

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
  // Only the prescription owner or staff may link, and only an approved, unlinked Rx can convert.
  if (prescription.customerEmail !== callerEmail && !staff) return Response.json({ error: 'Forbidden' }, { status: 403 })
  if (prescription.status !== 'approved') return Response.json({ error: 'Prescription not approved' }, { status: 400 })
  if (prescription.orderId !== null) return Response.json({ error: 'Prescription already linked' }, { status: 400 })

  const order = await db.select().from(orders).where(eq(orders.id, orderId)).then((r) => r[0])
  if (!order) return Response.json({ error: 'Order not found' }, { status: 404 })
  // Never allow linking to another customer's order; guest (null-email) orders are unclaimable here.
  if (order.customerEmail !== callerEmail && !staff) return Response.json({ error: 'Forbidden' }, { status: 403 })

  await setPrescriptionOrderId(db, id, orderId)
  await logAudit(db, {
    actorEmail: callerEmail,
    actorRole: role ?? null,
    action: 'prescriptionOrderLinked',
    entityType: 'prescription',
    entityId: id,
    metadata: { orderId },
  })
  return Response.json({ ok: true })
}
