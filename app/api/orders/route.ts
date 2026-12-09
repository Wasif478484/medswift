import { createHash, randomUUID } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { auth } from '../../../src/auth'
import { claimsFromRequest } from '../../../src/auth-mobile'
import { getDb } from '../../../src/db/client'
import { createOrder, getOrder, placeOrderOnce } from '../../../src/db/orders'
import { releaseExpiredReservations } from '../../../src/db/payments'
import { isValidCoords } from '../../../src/pricing'
import { createSafepayCheckoutUrl, createSafepayTracker, isSafepayConfigured } from '../../../src/payments/safepay'
import { orders } from '../../../src/db/schema'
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
  // Online payment is Safepay-only. In production, refuse to reserve stock without a configured gateway.
  if (validated.payment !== 'online') {
    return Response.json({ error: 'Only online payment via Safepay is available' }, { status: 400 })
  }
  const safepayReady = isSafepayConfigured()
  if (!safepayReady && process.env.NODE_ENV === 'production') {
    return Response.json({ error: 'Online payment is not configured' }, { status: 503 })
  }
  if (safepayReady && !validated.deliveryAddress) {
    return Response.json({ error: 'A delivery address is required' }, { status: 400 })
  }

  const buildInput = () => ({
    pharmacyId: validated.pharmacyId,
    area: validated.area,
    payment: 'card' as const,
    customerEmail: caller,
    customerLat: validated.customerLat,
    customerLng: validated.customerLng,
    deliveryAddress: validated.deliveryAddress,
    promoCode: validated.promoCode,
    lines: validated.lines,
  })

  const db = await getDb()
  await releaseExpiredReservations(db).catch(() => {})

  const attachCheckout = async (order: Awaited<ReturnType<typeof createOrder>>) => {
    if (!order) return order
    if (!safepayReady) return { ...order, orderId: order.id, checkoutUrl: null }
    const row = await db
      .select({ paymentStatus: orders.paymentStatus, paymentTracker: orders.paymentTracker })
      .from(orders)
      .where(eq(orders.id, order.id))
      .then((r) => r[0])
    if (!row || row.paymentStatus === 'paid') return { ...order, orderId: order.id, checkoutUrl: null }

    let tracker = row.paymentTracker
    if (!tracker) {
      tracker = await createSafepayTracker({ amountPkr: order.total, orderId: order.id })
      // Conditional write: concurrent replays keep the first tracker, never two live sessions.
      const updated = await db
        .update(orders)
        .set({ paymentTracker: tracker })
        .where(and(eq(orders.id, order.id), isNull(orders.paymentTracker)))
        .returning()
      tracker = updated[0]?.paymentTracker ?? tracker
    }

    const origin = process.env.AUTH_URL || new URL(request.url).origin
    const checkoutUrl = await createSafepayCheckoutUrl({
      tracker,
      redirectUrl: `${origin}/track?id=${order.id}&token=${order.trackToken}`,
      cancelUrl: `${origin}/checkout`,
    })
    return { ...order, orderId: order.id, checkoutUrl }
  }

  // Scope keys per caller; requestHash separately pins replays to the original body.
  // Anonymous guests get a scoped cookie so one guest cannot replay another's order.
  const guestMatch = /(?:^|;\s*)medswift_guest=([a-f0-9]{32})/.exec(request.headers.get('cookie') ?? '')
  const guestId = caller ? null : guestMatch?.[1] ?? randomUUID().replace(/-/g, '')
  const callerScope = caller ?? `guest:${guestId}`
  const requestHash = createHash('sha256').update(stableStringify(validated)).digest('hex')
  const respond = (body: unknown, status = 200) => {
    const res = Response.json(body, { status })
    if (!caller && guestId) {
      res.headers.append('Set-Cookie', `medswift_guest=${guestId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`)
    }
    return res
  }

  if (key) {
    let order
    try {
      order = await placeOrderOnce(db, { callerScope, key, requestHash, input: buildInput() })
    } catch (err) {
      if (err instanceof Error && err.message === 'Idempotency key reused with a different request') {
        return respond({ error: 'Idempotency key reused with a different request' }, 409)
      }
      if (err instanceof Error && err.message === 'Idempotency key expired') {
        return respond({ error: 'Idempotency key expired' }, 400)
      }
      return respond({ error: 'Could not place order' }, 400)
    }
    try {
      return respond(await attachCheckout(order))
    } catch {
      return respond({ error: 'Could not start online payment' }, 502)
    }
  }

  let order
  try {
    order = await createOrder(db, buildInput())
  } catch {
    return respond({ error: 'Could not place order' }, 400)
  }
  try {
    return respond(await attachCheckout(order))
  } catch {
    return respond({ error: 'Could not start online payment' }, 502)
  }
}

const AREA_IDS = ['gulshan', 'dha', 'clifton'] as const

function validateOrderBody(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>
  const pharmacyId = typeof b.pharmacyId === 'string' && b.pharmacyId.trim() ? b.pharmacyId.trim() : ''
  const area = typeof b.area === 'string' && (AREA_IDS as readonly string[]).includes(b.area) ? (b.area as (typeof AREA_IDS)[number]) : 'gulshan'
  if (b.payment === 'cod') return { ok: false as const, error: 'Cash on delivery is unavailable' }
  const payment = 'online' as const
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
  const customerLat = typeof b.customerLat === 'number' ? b.customerLat : null
  const customerLng = typeof b.customerLng === 'number' ? b.customerLng : null
  if ((customerLat === null) !== (customerLng === null)) {
    return { ok: false as const, error: 'customerLat and customerLng must be sent together' }
  }
  if (customerLat !== null && !isValidCoords({ lat: customerLat, lng: customerLng })) {
    return { ok: false as const, error: 'invalid customer coordinates' }
  }
  let deliveryAddress: Record<string, unknown> | null = null
  if (b.deliveryAddress !== undefined && b.deliveryAddress !== null) {
    const raw = b.deliveryAddress
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false as const, error: 'invalid deliveryAddress' }
    const entry = raw as Record<string, unknown>
    const addressLine = typeof entry.addressLine === 'string' ? entry.addressLine.trim() : ''
    if (!addressLine) return { ok: false as const, error: 'deliveryAddress.addressLine required' }
    deliveryAddress = {
      addressLine,
      area: typeof entry.area === 'string' && (AREA_IDS as readonly string[]).includes(entry.area) ? entry.area : area,
      recipientName: typeof entry.recipientName === 'string' ? entry.recipientName.trim() : '',
      phone: typeof entry.phone === 'string' ? entry.phone.trim() : '',
    }
  }
  const promoCode =
    typeof b.promoCode === 'string' && b.promoCode.trim()
      ? b.promoCode.trim().toUpperCase().slice(0, 40)
      : null
  return {
    ok: true as const,
    pharmacyId,
    area,
    payment,
    lines,
    customerLat,
    customerLng,
    deliveryAddress,
    promoCode,
  }
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value as Record<string, unknown>).sort().map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

