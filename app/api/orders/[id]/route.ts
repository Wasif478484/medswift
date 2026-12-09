import { eq } from 'drizzle-orm'

import { getDb } from '../../../../src/db/client'
import { getOrder, pharmacyAction } from '../../../../src/db/orders'
import { releaseExpiredReservations } from '../../../../src/db/payments'
import { getRider } from '../../../../src/db/riders'
import { orders, pharmacies } from '../../../../src/db/schema'
import { requireApiRole } from '../../../../src/auth-guards'
import { canPharmacyActOnOrder, canReadOrder, getOrderRecord } from '../../../../src/db/order-access'
import { auth } from '../../../../src/auth'
import { claimsFromRequest } from '../../../../src/auth-mobile'
import { isValidCoords } from '../../../../src/pricing'
import { canSeeOtp, etaForOrder } from '../../../../src/track'

async function callerIdentity(request: Request) {
  const staff = await requireApiRole(request, 'pharmacy', 'rider', 'admin')
  if (staff) {
    return {
      email: staff.email,
      role: staff.role,
      pharmacyId: staff.pharmacyId,
      riderId: staff.riderId,
    }
  }
  let session: { user?: { email?: string | null; role?: string | null } } | null = null
  try { session = await auth() } catch { session = null }
  const claims = await claimsFromRequest(request).catch(() => null)
  const email = session?.user?.email ?? claims?.email ?? null
  const role = session?.user?.role ?? claims?.role ?? null
  return {
    email,
    role: role === 'customer' ? 'customer' as const : null,
    pharmacyId: null,
    riderId: null,
  }
}
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await getDb()
  await releaseExpiredReservations(db).catch(() => {})
  const order = await getOrder(db, id)
  if (!order) return Response.json({ error: 'Not found' }, { status: 404 })
  const record = await getOrderRecord(db, id)
  const token = new URL(request.url).searchParams.get('token')
  const identity = await callerIdentity(request)
  if (!record || !canReadOrder(record, identity, token)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const otpVisible = canSeeOtp({
    token,
    orderToken: record.trackToken,
    callerEmail: identity.email,
    orderEmail: record.customerEmail,
  })
  const [pharmacyRow, otpRow, rider] = await Promise.all([
    db
      .select({
        name: pharmacies.name,
        address: pharmacies.address,
        lat: pharmacies.lat,
        lng: pharmacies.lng,
      })
      .from(pharmacies)
      .where(eq(pharmacies.id, record.pharmacyId))
      .then((rows) => rows[0]),
    otpVisible
      ? db
          .select({ deliveryOtp: orders.deliveryOtp })
          .from(orders)
          .where(eq(orders.id, record.id))
          .then((rows) => rows[0])
      : null,
    record.status === 4 && record.riderId ? getRider(db, record.riderId) : null,
  ])

  const pharmacyCoords = pharmacyRow ? { lat: pharmacyRow.lat, lng: pharmacyRow.lng } : null
  const pharmacyLocation =
    pharmacyRow && isValidCoords(pharmacyCoords)
      ? {
          lat: pharmacyCoords.lat,
          lng: pharmacyCoords.lng,
          address: pharmacyRow.address,
          name: pharmacyRow.name,
        }
      : null

  // A rider position exists only while out for delivery and only when it is real.
  let riderLocation: { lat: number; lng: number; updatedAt: string | null } | null = null
  if (rider) {
    const riderCoords = { lat: rider.currentLat, lng: rider.currentLng }
    if (isValidCoords(riderCoords)) {
      riderLocation = {
        lat: riderCoords.lat,
        lng: riderCoords.lng,
        updatedAt: rider.lastLocationAt?.toISOString() ?? null,
      }
    }
  }

  const customerCoords = { lat: order.customerLat, lng: order.customerLng }
  const customerLocation = isValidCoords(customerCoords) ? customerCoords : null

  const payload: Record<string, unknown> = {
    ...order,
    riderLocation,
    pharmacyLocation,
    customerLocation,
    etaMin: etaForOrder({ rider: riderLocation, customer: customerLocation }),
  }
  if (otpVisible && otpRow?.deliveryOtp) payload.deliveryOtp = otpRow.deliveryOtp
  return Response.json(payload)
}

const PHARMACY_ACTIONS = ['accept', 'ready', 'complete'] as const

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const identity = await requireApiRole(request, 'pharmacy', 'rider', 'admin')
  if (!identity) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  let body: unknown
  try { body = await request.json() } catch { return Response.json({ error: 'Malformed JSON' }, { status: 400 }) }
  const action = (body as { action?: unknown })?.action
  if (identity.role === 'rider') {
    // Rider status changes go through /api/rider with assignment checks.
    return Response.json({ error: 'Use /api/rider' }, { status: 403 })
  }
  if (typeof action !== 'string' || !(PHARMACY_ACTIONS as readonly string[]).includes(action)) {
    return Response.json({ error: 'Invalid action' }, { status: 400 })
  }
  const db = await getDb()
  const record = await getOrderRecord(db, id)
  if (!record) return Response.json({ error: 'Not found' }, { status: 404 })
  if (!canPharmacyActOnOrder(record, identity)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  const order = await pharmacyAction(db, id, action as (typeof PHARMACY_ACTIONS)[number])
  if (!order) return Response.json({ error: 'Illegal transition' }, { status: 400 })
  return Response.json(order)
}

