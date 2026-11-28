import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { listReadyOrders, riderAccept, riderAdvance } from '../../../src/db/orders'
import { claimsFromRequest } from '../../../src/auth-mobile'

export async function GET(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims || claims.role !== 'rider') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const orders = await listReadyOrders(await getDb())
  return NextResponse.json(orders)
}

export async function POST(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims || claims.role !== 'rider') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json()
  const db = await getDb()
  const result = body.action === 'accept'
    ? await riderAccept(db, Number(body.orderId))
    : body.action === 'advance'
      ? await riderAdvance(db, Number(body.orderId))
      : null
  return NextResponse.json(result)
}
