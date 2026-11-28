import { getDb } from '../../../src/db/client'
import { createOrder } from '../../../src/db/orders'

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000
const IDEMPOTENCY_MAX = 100
const idempotencyStore = new Map<
  string,
  { expires: number; result?: unknown; promise?: Promise<unknown> }
>()

function evictIfNeeded() {
  while (idempotencyStore.size >= IDEMPOTENCY_MAX) {
    const oldest = idempotencyStore.keys().next().value
    if (oldest === undefined) break
    idempotencyStore.delete(oldest)
  }
}

export async function POST(request: Request) {
  const body = await request.json()
  const key = request.headers.get('idempotency-key')

  const buildInput = () => ({
    pharmacyId: body.pharmacyId,
    area: body.area,
    payment: body.payment ?? 'cod',
    customerEmail: body.customerEmail ?? null,
    lines: body.lines,
  })

  if (key) {
    const existing = idempotencyStore.get(key)
    if (existing && existing.expires > Date.now()) {
      if (existing.promise) {
        const order = await existing.promise
        return Response.json(order)
      }
      if (existing.result !== undefined) {
        return Response.json(existing.result)
      }
    } else if (existing) {
      idempotencyStore.delete(key)
    }

    evictIfNeeded()
    const promise = createOrder(await getDb(), buildInput())
    idempotencyStore.set(key, { expires: Date.now() + IDEMPOTENCY_TTL_MS, promise })

    try {
      const order = await promise
      const entry = idempotencyStore.get(key)
      if (entry) {
        entry.result = order
        entry.promise = undefined
        entry.expires = Date.now() + IDEMPOTENCY_TTL_MS
      }
      return Response.json(order)
    } catch (err) {
      idempotencyStore.delete(key)
      throw err
    }
  }

  const order = await createOrder(await getDb(), buildInput())
  return Response.json(order)
}
