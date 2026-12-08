import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { listReadyOrders, riderAccept, riderAdvance } from '../../../src/db/orders'
import { requireApiRole } from '../../../src/auth-guards'
import { setRiderOnline } from '../../../src/db/riders'

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const orders = await listReadyOrders(await getDb())
  // Do not expose jobs already assigned to another rider.
  return NextResponse.json(orders.filter((order) => order && (!order.riderId || order.riderId === identity.riderId)))
}

export async function POST(request: Request) {
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!identity.riderId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const body = await request.json().catch(() => ({}))
  const db = await getDb()
  if (body.action === 'online') {
    const online = Boolean(body.online)
    await setRiderOnline(db, identity.riderId, online)
    return NextResponse.json({ ok: true, online })
  }
  const result = body.action === 'accept'
    ? await riderAccept(db, Number(body.orderId), identity.riderId)
    : body.action === 'advance'
      ? await riderAdvance(db, Number(body.orderId), identity.riderId)
      : null
  return NextResponse.json(result)
}
