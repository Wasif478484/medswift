import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import { createOrder, getOrder } from '../../../src/db/orders'
import { listCustomerOrderIds } from '../../../src/db/customers'

export async function GET(request: Request) {
  const session = await auth()
  let email = session?.user?.email ?? null
  if (!email) email = (await claimsFromRequest(request))?.email ?? null
  if (!email) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  const ids = await listCustomerOrderIds(db, email)
  const orders = await Promise.all(ids.map((id) => getOrder(db, id)))
  return Response.json(orders.filter(Boolean))
}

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

  // Guest checkout stays public, but order attribution comes from the authenticated caller, never the body.
  let caller: string | null = null
  try {
    const session = await auth()
    caller = session?.user?.email ?? null
  } catch {
    caller = null
  }
  if (!caller) caller = (await claimsFromRequest(request))?.email ?? null

  const buildInput = () => ({
    pharmacyId: body.pharmacyId,
    area: body.area,
    payment: body.payment ?? 'cod',
    customerEmail: caller,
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
    // Register the in-flight promise before awaiting the DB so concurrent replays share it.
    const promise = (async () => createOrder(await getDb(), buildInput()))()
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
