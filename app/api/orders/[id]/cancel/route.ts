import { auth } from '../../../../../src/auth'
import { claimsFromRequest } from '../../../../../src/auth-mobile'
import { cancelOrder } from '../../../../../src/db/cancellation'
import { getDb } from '../../../../../src/db/client'
import { getOrderRecord } from '../../../../../src/db/order-access'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await getDb()
  const record = await getOrderRecord(db, id)
  if (!record) return Response.json({ error: 'Not found' }, { status: 404 })

  let session: { user?: { email?: string | null; role?: string | null } } | null = null
  try {
    session = await auth()
  } catch {
    session = null
  }
  const claims = await claimsFromRequest(request).catch(() => null)
  const email = session?.user?.email ?? claims?.email ?? null
  const role = session?.user?.role ?? claims?.role ?? null

  const token = new URL(request.url).searchParams.get('token')
  const tokenOk = Boolean(token && token === record.trackToken)
  if (!email && !tokenOk) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const ownsOrder = Boolean(email && record.customerEmail && email === record.customerEmail)
  if (!ownsOrder && !tokenOk) return Response.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { refundPending } = await cancelOrder(db, {
      orderId: record.id,
      actorEmail: email,
      actorRole: role,
    })
    return Response.json({ ok: true, refundPending })
  } catch (err) {
    if (err instanceof Error && err.message === 'Order cannot be cancelled') {
      return Response.json({ error: err.message }, { status: 409 })
    }
    throw err
  }
}
