import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { getOrder, listReadyOrders, riderAccept, riderAdvance } from '../../../src/db/orders'
import { orders as ordersTable } from '../../../src/db/schema'
import { requireApiRole } from '../../../src/auth-guards'
import { setRiderOnline } from '../../../src/db/riders'

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  const ready = await listReadyOrders(db)
  // Jobs already assigned to this rider stay visible through the OTP step.
  const assigned = identity.riderId
    ? await db
        .select({ id: ordersTable.id })
        .from(ordersTable)
        .where(and(eq(ordersTable.status, 4), eq(ordersTable.riderId, identity.riderId)))
    : []
  const active = await Promise.all(assigned.map((row) => getOrder(db, row.id)))
  // Do not expose jobs already assigned to another rider.
  return NextResponse.json(
    [...ready, ...active].filter((order) => order && (!order.riderId || order.riderId === identity.riderId)),
  )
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
  if (body.action === 'accept') {
    if (body.sealConfirmed !== true) {
      return NextResponse.json({ error: 'Confirm the seal is intact' }, { status: 400 })
    }
    try {
      const result = await riderAccept(db, Number(body.orderId), identity.riderId, { sealConfirmed: true })
      return result
        ? NextResponse.json(result)
        : NextResponse.json({ error: 'Could not accept this pickup' }, { status: 400 })
    } catch (err) {
      return NextResponse.json({ error: (err as Error).message }, { status: 409 })
    }
  }
  if (body.action === 'advance') {
    if (typeof body.otp !== 'string' || !/^\d{4}$/.test(body.otp)) {
      return NextResponse.json({ error: 'Enter the 4-digit delivery code' }, { status: 400 })
    }
    const result = await riderAdvance(db, Number(body.orderId), identity.riderId, { otp: body.otp })
    return result
      ? NextResponse.json(result)
      : NextResponse.json({ error: 'Incorrect delivery code' }, { status: 400 })
  }
  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
