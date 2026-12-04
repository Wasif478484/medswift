import { randomUUID } from 'node:crypto'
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
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Malformed JSON' }, { status: 400 })
  }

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

  const validated = validateOrderBody(body)
  if (!validated.ok) return Response.json({ error: validated.error }, { status: 400 })
  // No payment provider is configured; never pretend a card/wallet payment succeeded.
  if (validated.payment !== 'cod') {
    return Response.json({ error: 'Only cash on delivery is available' }, { status: 400 })
  }

  const buildInput = () => ({
    pharmacyId: validated.pharmacyId,
    area: validated.area,
    payment: 'cod' as const,
    customerEmail: caller,
    lines: validated.lines,
  })

  // Scope idempotency to caller + body so one user's key cannot replay another's order.
  // Anonymous guests get a scoped cookie so one guest cannot replay another's order.
  const guestMatch = /(?:^|;\s*)medswift_guest=([a-f0-9]{32})/.exec(request.headers.get('cookie') ?? '')
  const guestId = caller ? null : guestMatch?.[1] ?? randomUUID().replace(/-/g, '')
  const scope = `${caller ?? `guest:${guestId}`}:${stableStringify(validated)}`
  const storeKey = key ? `${key}:${scope}` : null
  const respond = (body: unknown, status = 200) => {
    const res = Response.json(body, { status })
    if (!caller && guestId) {
      res.headers.append('Set-Cookie', `medswift_guest=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`)
    }
    return res
  }

  if (storeKey) {
    const existing = idempotencyStore.get(storeKey)
    if (existing && existing.expires > Date.now()) {
      if (existing.promise) return respond(await existing.promise)
      if (existing.result !== undefined) return respond(existing.result)
    } else if (existing) {
      idempotencyStore.delete(storeKey)
    }

    evictIfNeeded()
    // Register the in-flight promise before awaiting the DB so concurrent replays share it.
    const promise = (async () => createOrder(await getDb(), buildInput()))()
    idempotencyStore.set(storeKey, { expires: Date.now() + IDEMPOTENCY_TTL_MS, promise })

    try {
      const order = await promise
      const entry = idempotencyStore.get(storeKey)
      if (entry) {
        entry.result = order
        entry.promise = undefined
        entry.expires = Date.now() + IDEMPOTENCY_TTL_MS
      }
      return respond(order)
    } catch {
      idempotencyStore.delete(storeKey)
      return respond({ error: 'Could not place order' }, 400)
    }
  }

  try {
    const order = await createOrder(await getDb(), buildInput())
    return respond(order)
  } catch {
    return respond({ error: 'Could not place order' }, 400)
  }
}

const AREA_IDS = ['gulshan', 'dha', 'clifton'] as const
const PAYMENT_METHODS = ['cod', 'card', 'wallet'] as const

function validateOrderBody(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>
  const pharmacyId = typeof b.pharmacyId === 'string' && b.pharmacyId.trim() ? b.pharmacyId.trim() : ''
  const area = typeof b.area === 'string' && (AREA_IDS as readonly string[]).includes(b.area) ? (b.area as (typeof AREA_IDS)[number]) : 'gulshan'
  const payment = typeof b.payment === 'string' && (PAYMENT_METHODS as readonly string[]).includes(b.payment) ? b.payment : 'cod'
  if (!pharmacyId) return { ok: false as const, error: 'pharmacyId required' }
  if (!Array.isArray(b.lines) || b.lines.length === 0) return { ok: false as const, error: 'lines required' }
  if (b.lines.length > 50) return { ok: false as const, error: 'too many lines' }
  const lines: { medicineId: string; qty: number }[] = []
  for (const raw of b.lines) {
    const line = (raw ?? {}) as Record<string, unknown>
    const medicineId = typeof line.medicineId === 'string' && line.medicineId.trim() ? line.medicineId.trim() : ''
    if (!medicineId) return { ok: false as const, error: 'invalid medicineId' }
    if (!Number.isInteger(line.qty) || (line.qty as number) <= 0) return { ok: false as const, error: 'invalid qty' }
    lines.push({ medicineId, qty: line.qty as number })
  }
  return { ok: true as const, pharmacyId, area, payment: payment as string, lines }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value as Record<string, unknown>).sort().map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

