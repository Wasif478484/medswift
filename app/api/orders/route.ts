import { getDb } from '../../../src/db/client'
import { createOrder } from '../../../src/db/orders'

export async function POST(request: Request) {
  const body = await request.json()
  const order = await createOrder(await getDb(), {
    pharmacyId: body.pharmacyId,
    area: body.area,
    payment: body.payment ?? 'cod',
    lines: body.lines,
  })
  return Response.json(order)
}
