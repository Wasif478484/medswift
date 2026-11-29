import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { listReadyOrders, riderAccept, riderAdvance } from '../../../src/db/orders'
import { requireApiRole } from '../../../src/auth-guards'

export async function GET(request: Request) {
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const orders = await listReadyOrders(await getDb())
  return NextResponse.json(orders)
}

export async function POST(request: Request) {
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json()
  const db = await getDb()
  const result = body.action === 'accept'
    ? await riderAccept(db, Number(body.orderId))
    : body.action === 'advance'
      ? await riderAdvance(db, Number(body.orderId))
      : null
  return NextResponse.json(result)
}
