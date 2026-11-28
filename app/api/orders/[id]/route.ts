import { getDb } from '../../../../src/db/client'
import { advanceOrder, getOrder } from '../../../../src/db/orders'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await getOrder(await getDb(), id)
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(order)
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await advanceOrder(await getDb(), id)
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  return Response.json(order)
}
