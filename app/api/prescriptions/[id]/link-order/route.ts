import { eq } from 'drizzle-orm'
import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { getDb } from '../../../../../src/db/client'
import { setPrescriptionOrderId } from '../../../../../src/db/prescriptions'
import { orders, prescriptions } from '../../../../../src/db/schema'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const claims = await claimsFromRequest(request)
  const callerEmail = session?.user?.email ?? claims?.email ?? null
  if (!callerEmail) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const role = (session?.user?.role ?? claims?.role ?? null) as string | null
  const staff = role === 'pharmacy' || role === 'admin'

  const { id } = await params

  // Validate orderId: must be a finite integer.
  const body = await request.json().catch(() => ({}))
  const orderId = typeof body?.orderId === 'number'
    ? body.orderId
    : typeof body?.orderId === 'string' && body.orderId.trim() !== ''
      ? Number(body.orderId)
      : NaN
  if (!Number.isInteger(orderId)) return Response.json({ error: 'Invalid orderId' }, { status: 400 })

  const db = await getDb()

  const prescription = await db.select().from(prescriptions).where(eq(prescriptions.id, id)).then((r) => r[0])
  if (!prescription) return Response.json({ error: 'Prescription not found' }, { status: 404 })
  if (prescription.customerEmail !== callerEmail && !staff) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  // getOrder does not expose customerEmail; query orders directly.
  const order = await db.select().from(orders).where(eq(orders.id, orderId)).then((r) => r[0])
  if (!order) return Response.json({ error: 'Order not found' }, { status: 404 })
  if (order.customerEmail !== callerEmail && order.customerEmail !== null && !staff) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }

  await setPrescriptionOrderId(db, id, orderId)
  return Response.json({ ok: true })
}
