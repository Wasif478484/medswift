import { getDb } from '../../../../src/db/client'
import { advanceOrder, getOrder } from '../../../../src/db/orders'
import { requireApiRole } from '../../../../src/auth-guards'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await getOrder(await getDb(), id)
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(order)
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  // Order progression is staff-only.
  const identity = await requireApiRole(request, 'pharmacy', 'rider', 'admin')
  if (!identity) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const order = await advanceOrder(await getDb(), id)
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(order)
}
