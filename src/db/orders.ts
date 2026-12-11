import { randomInt, randomUUID } from 'node:crypto'
import { and, eq, gt, gte, isNull, or, sql } from 'drizzle-orm'
import { freeDeliveryOver } from '../data'
import type { AreaId, PaymentMethod } from '../data'
import { deliveryFeeFor, haversineKm, isValidCoords, MAX_RIDER_CASH_IN_HAND, riderPayoutFor } from '../pricing'
import type { Coords } from '../pricing'
import { calculatePromoDiscount } from '../promo'
import { createNotification } from './notifications'
import { idempotencyKeys, medicines, orderLines, orders, pharmacies, promoCodes, riders as ridersTable, stockEntries } from './schema'

import type { Db } from './types'

export interface PlaceOrderLine {
  medicineId: string
  qty: number
}

export interface PlaceOrderInput {
  pharmacyId: string
  area: AreaId
  payment: PaymentMethod
  customerEmail?: string | null
  customerLat?: number | null
  customerLng?: number | null
  deliveryAddress?: Record<string, unknown> | null
  promoCode?: string | null
  lines: PlaceOrderLine[]
}

export type DbTx = Db extends { transaction(transaction: (tx: infer Tx) => Promise<unknown>): unknown } ? Tx : never

export type PlacedOrder = NonNullable<Awaited<ReturnType<typeof getOrder>>>

export interface PlaceOrderOnceArgs {
  callerScope: string
  key: string
  requestHash: string
  input: PlaceOrderInput
}

const IDEMPOTENCY_TTL_MS = 5 * 60 * 1000

export interface OrderActionOptions {
  batchNumber?: string | null
  packingPhotoUrl?: string | null
  rejectionReason?: string | null
  sealConfirmed?: boolean
  otp?: string | null
}

// An unrecorded expiry is not expired; a recorded past expiry blocks sale.
const stockNotExpired = () => or(isNull(stockEntries.expiryDate), gt(stockEntries.expiryDate, new Date()))

// Customer-facing order updates; in-app first, email is best effort.
async function notifyOrderCustomer(db: Db, orderId: number, title: string, body: string) {
  const customer = await db
    .select({ email: orders.customerEmail })
    .from(orders)
    .where(eq(orders.id, orderId))
    .then((r) => r[0])
  if (!customer?.email) return
  await createNotification(db, { recipientEmail: customer.email, title, body, entityId: String(orderId) }).catch(() => {})
}

function validateOrderInputShape(input: PlaceOrderInput) {
  if (!input.pharmacyId || !Array.isArray(input.lines) || input.lines.length === 0) {
    throw new Error('Invalid order')
  }
  for (const line of input.lines) {
    if (!line.medicineId || !Number.isInteger(line.qty) || line.qty <= 0) {
      throw new Error('Invalid order line')
    }
  }
}

export async function createOrderWithTx(tx: DbTx, input: PlaceOrderInput): Promise<PlacedOrder> {
  validateOrderInputShape(input)
  // Merge duplicate medicine lines before checking stock so each unit is reserved once.
  const merged = new Map<string, number>()
  for (const line of input.lines) {
    merged.set(line.medicineId, (merged.get(line.medicineId) ?? 0) + line.qty)
  }
  const lines = [...merged].map(([medicineId, qty]) => ({ medicineId, qty }))

  // Never accept orders from a closed or unverified pharmacy.
  const store = await tx.select().from(pharmacies).where(eq(pharmacies.id, input.pharmacyId)).then((r) => r[0])
  if (!store || !store.open || !store.verified) throw new Error('Pharmacy is not open for orders')
  // Prices come from the live shelf inside the transaction; client prices are ignored.
  const priced: { medicineId: string; qty: number; price: number }[] = []
  for (const line of lines) {
    const stock = await tx
      .select()
      .from(stockEntries)
      .where(
        and(
          eq(stockEntries.pharmacyId, input.pharmacyId),
          eq(stockEntries.medicineId, line.medicineId),
          stockNotExpired(),
        ),
      )
    if (!stock[0] || stock[0].qty < line.qty) {
      throw new Error(`Insufficient stock for ${line.medicineId}`)
    }
    priced.push({ ...line, price: stock[0].price })
  }

  const subtotal = priced.reduce((sum, line) => sum + line.price * line.qty, 0)
  const customer =
    input.customerLat != null && input.customerLng != null
      ? { lat: input.customerLat, lng: input.customerLng }
      : null
  const pharmacyCoords =
    store.lat != null && store.lng != null ? { lat: store.lat, lng: store.lng } : null
  // Real distance only when both endpoints are real; otherwise fall back to the flat fee.
  const distanceKm =
    isValidCoords(customer) && isValidCoords(pharmacyCoords)
      ? haversineKm(pharmacyCoords, customer as Coords)
      : null
  const fee = deliveryFeeFor(distanceKm, subtotal)

  // Promo codes are re-validated server-side; the client cannot choose the discount.
  let discountAmount = 0
  let promoCode: string | null = null
  if (input.promoCode) {
    const code = input.promoCode.trim().toUpperCase()
    const promo = await tx.select().from(promoCodes).where(eq(promoCodes.code, code)).then((r) => r[0])
    if (!promo) throw new Error('Invalid promo code')
    const result = calculatePromoDiscount(promo, subtotal)
    if (!result.ok) throw new Error(result.error)
    discountAmount = result.discount
    promoCode = code
  }

  const total = Math.max(0, subtotal + fee - discountAmount)
  const deliveryPayout = riderPayoutFor(distanceKm)
  const commissionAmount = Math.round(subtotal * store.commissionRate)
  const deliveryOtp = String(randomInt(1000, 10000))
  const draftNumber = `pending-${randomUUID()}`

  const [inserted] = await tx
    .insert(orders)
    .values({
      pharmacyId: input.pharmacyId,
      area: input.area,
      payment: 'cod',
      status: 1,
      subtotal,
      fee,
      total,
      customerEmail: input.customerEmail ?? null,
      orderNumber: draftNumber,
      trackToken: randomUUID().replace(/-/g, ''),
      customerLat: customer?.lat ?? null,
      customerLng: customer?.lng ?? null,
      deliveryAddress: input.deliveryAddress ?? null,
      deliveryOtp,
      deliveryPayout,
      commissionAmount,
      discountAmount,
      promoCode,
      // COD: nothing is owed to the gateway; cash is collected at delivery.
      paymentStatus: 'cod_pending',
    })
    .returning()

  await tx
    .update(orders)
    .set({ orderNumber: `MS-${inserted.id}` })
    .where(eq(orders.id, inserted.id))

  await tx.insert(orderLines).values(
    priced.map((line) => ({
      orderId: inserted.id,
      medicineId: line.medicineId,
      qty: line.qty,
      price: line.price,
    })),
  )

  for (const line of priced) {
    // Conditional decrement prevents overselling when two buyers reserve the last unit.
    const reserved = await tx
      .update(stockEntries)
      .set({ qty: sql`${stockEntries.qty} - ${line.qty}` })
      .where(
        and(
          eq(stockEntries.pharmacyId, input.pharmacyId),
          eq(stockEntries.medicineId, line.medicineId),
          gte(stockEntries.qty, line.qty),
          stockNotExpired(),
        ),
      )
      .returning()
    if (!reserved[0]) throw new Error(`Insufficient stock for ${line.medicineId}`)
  }

  const order = await getOrder(tx as Db, inserted.id)
  if (!order) throw new Error('Could not place order')
  return order
}

export async function createOrder(db: Db, input: PlaceOrderInput): Promise<PlacedOrder | null> {
  // Reject invalid input before opening a transaction; createOrderWithTx rechecks inside.
  validateOrderInputShape(input)
  return db.transaction(async (tx) => createOrderWithTx(tx, input))
}

// One durable checkout per (callerScope,key); advisory lock serializes replays across instances.
export async function placeOrderOnce(db: Db, args: PlaceOrderOnceArgs): Promise<PlacedOrder> {
  const lockName = args.callerScope + ':' + args.key
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockName}))`)

    const existing = await tx
      .select()
      .from(idempotencyKeys)
      .where(and(eq(idempotencyKeys.callerScope, args.callerScope), eq(idempotencyKeys.key, args.key)))
      .then((r) => r[0])

    if (existing) {
      if (existing.requestHash !== args.requestHash) throw new Error('Idempotency key reused with a different request')
      // Replay within original retention returns the original; expired keys are not silently recreated.
      if (existing.expiresAt.getTime() <= Date.now()) throw new Error('Idempotency key expired')
      if (existing.orderId !== null) {
        const order = await getOrder(tx as Db, existing.orderId)
        if (order) return order
      }
    }

    const order = await createOrderWithTx(tx, args.input)
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + IDEMPOTENCY_TTL_MS)

    if (existing) {
      await tx
        .update(idempotencyKeys)
        .set({ requestHash: args.requestHash, orderId: order.id, expiresAt })
        .where(and(eq(idempotencyKeys.callerScope, args.callerScope), eq(idempotencyKeys.key, args.key)))
    } else {
      await tx.insert(idempotencyKeys).values({
        callerScope: args.callerScope,
        key: args.key,
        requestHash: args.requestHash,
        orderId: order.id,
        createdAt,
        expiresAt,
      })
    }
    return order
  })
}

export async function getOrder(db: Db, id: number | string) {
  const orderId = typeof id === 'string' ? Number(id.replace(/^MS-/, '')) : id
  const rows = await db.select().from(orders).where(eq(orders.id, orderId))
  if (!rows[0]) return null
  const order = rows[0]
  const lines = await db
    .select()
    .from(orderLines)
    .innerJoin(medicines, eq(orderLines.medicineId, medicines.id))
    .where(eq(orderLines.orderId, order.id))
  const pharmacyRows = await db
    .select()
    .from(pharmacies)
    .where(eq(pharmacies.id, order.pharmacyId))
  const pharmacy = pharmacyRows[0]
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    trackToken: order.trackToken,
    riderId: order.riderId,
    batchNumber: order.batchNumber,
    packingPhotoUrl: order.packingPhotoUrl,
    pharmacy: pharmacy
      ? {
          id: pharmacy.id,
          name: pharmacy.name,
          monogram: pharmacy.monogram,
          area: pharmacy.area,
          address: pharmacy.address,
          rating: pharmacy.rating,
          reviews: pharmacy.reviews,
          open: pharmacy.open,
          hours: pharmacy.hours,
          verified: pharmacy.verified,
          distances: pharmacy.distances,
          stock: {},
        }
      : null,
    area: order.area as AreaId,
    payment: order.payment as PaymentMethod,
    deliveryAddress: order.deliveryAddress ?? null,
    customerLat: order.customerLat ?? null,
    customerLng: order.customerLng ?? null,
    status: order.status,
    rerouted: order.rerouted,
    subtotal: order.subtotal,
    fee: order.fee,
    total: order.total,
    placedAt: order.placedAt,
    lines: lines.map((row) => ({
      medicine: {
        id: row.medicines.id,
        name: row.medicines.name,
        brand: row.medicines.brand,
        manufacturer: row.medicines.manufacturer,
        salt: row.medicines.salt,
        strength: row.medicines.strength,
        form: row.medicines.form as any,
        pack: row.medicines.pack,
        category: row.medicines.category as any,
        rx: row.medicines.rx,
        tone: row.medicines.tone as any,
      },
      qty: row.order_lines.qty,
      price: row.order_lines.price,
    })),
  }
}

export async function listOrdersForPharmacy(db: Db, pharmacyId: string) {
  // COD orders awaiting cash and already-paid orders both enter the fulfilment queue.
  const rows = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.pharmacyId, pharmacyId),
        or(eq(orders.paymentStatus, 'cod_pending'), eq(orders.paymentStatus, 'paid')),
      ),
    )
  const result = []
  for (const order of rows) {
    result.push(await getOrder(db, order.id))
  }
  return result.filter(Boolean)
}

export async function pharmacyAction(
  db: Db,
  orderId: number | string,
  action: 'accept' | 'reject' | 'ready' | 'complete',
  opts: OrderActionOptions = {},
) {
  const order = await getOrder(db, orderId)
  if (!order) return null
  const legal =
    action === 'reject'
      ? (order.status === 0 || order.status === 1) && !order.rerouted
      : action === 'accept'
        ? order.status <= 1
        : action === 'ready'
          ? order.status === 2
          : action === 'complete' && order.status === 3
  if (!legal) return null
  // Packing proof is required before an accepted order can be marked ready.
  if (
    action === 'ready' &&
    (!opts.batchNumber?.trim() || !opts.packingPhotoUrl?.trim())
  ) return null
  if (action === 'reject') {
    const result = await db.transaction(async (tx) => {
      // Re-check under the transaction so concurrent rejects cannot restock twice.
      const currentOrder = await tx.select().from(orders).where(eq(orders.id, order.id)).then((r) => r[0])
      if (!currentOrder || currentOrder.rerouted || (currentOrder.status !== 0 && currentOrder.status !== 1)) {
        throw new Error('Illegal transition')
      }
      const currentPharmacyId = order.pharmacy?.id ?? ''
      for (const line of order.lines) {
        await tx
          .update(stockEntries)
          .set({ qty: sql`${stockEntries.qty} + ${line.qty}` })
          .where(
            and(
              eq(stockEntries.pharmacyId, currentPharmacyId),
              eq(stockEntries.medicineId, line.medicine.id),
            ),
          )
      }
      const candidates = await tx
        .select()
        .from(pharmacies)
        .where(
          and(
            eq(pharmacies.open, true),
            eq(pharmacies.verified, true),
            eq(pharmacies.suspended, false),
          ),
        )
      for (const candidate of candidates) {
        if (candidate.id === currentPharmacyId) continue
        let available = true
        for (const line of order.lines) {
          const rows = await tx
            .select()
            .from(stockEntries)
            .where(
              and(
                eq(stockEntries.pharmacyId, candidate.id),
                eq(stockEntries.medicineId, line.medicine.id),
                stockNotExpired(),
              ),
            )
          if (!rows[0] || rows[0].qty < line.qty) { available = false; break }
        }
        if (!available) continue
        for (const line of order.lines) {
          const reserved = await tx
            .update(stockEntries)
            .set({ qty: sql`${stockEntries.qty} - ${line.qty}` })
            .where(
              and(
                eq(stockEntries.pharmacyId, candidate.id),
                eq(stockEntries.medicineId, line.medicine.id),
                stockNotExpired(),
                gte(stockEntries.qty, line.qty),
              ),
            )
            .returning()
          if (!reserved[0]) throw new Error('Insufficient stock during re-routing')
        }
        const moved = await tx
          .update(orders)
          .set({ pharmacyId: candidate.id, status: 1, rerouted: true })
          .where(and(eq(orders.id, order.id), eq(orders.status, currentOrder.status), eq(orders.rerouted, false)))
          .returning()
        if (!moved[0]) throw new Error('Illegal transition')
        return getOrder(tx as Db, order.id)
      }
      const held = await tx
        .update(orders)
        .set({
          status: 0,
          rerouted: true,
          cancellationReason: opts.rejectionReason?.trim() || 'Rejected by pharmacy',
        })
        .where(and(eq(orders.id, order.id), eq(orders.status, currentOrder.status), eq(orders.rerouted, false)))
        .returning()
      if (!held[0]) throw new Error('Illegal transition')
      return getOrder(tx as Db, order.id)
    })
    await notifyOrderCustomer(
      db,
      order.id,
      result?.rerouted ? 'Pharmacy could not fulfil your order' : 'Pharmacy update',
      result?.rerouted
        ? 'We are matching your order with another pharmacy.'
        : 'Your order is waiting for a pharmacy.',
    )
    return result
  }
  const next = action === 'accept' ? 2 : action === 'ready' ? 3 : 4
  const proof = action === 'ready'
    ? { batchNumber: opts.batchNumber!.trim(), packingPhotoUrl: opts.packingPhotoUrl!.trim() }
    : {}
  const updated = await db
    .update(orders)
    .set({ status: next, ...proof })
    .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
    .returning()
  if (!updated[0]) return null
  const message =
    action === 'accept'
      ? ['Pharmacy accepted your order', 'Your order is being prepared.']
      : action === 'ready'
        ? ['Order ready', 'Your order is packed and waiting for a rider.']
        : ['Order handed to rider', 'A rider is collecting your order.']
  await notifyOrderCustomer(db, order.id, message[0], message[1])
  return getOrder(db, order.id)
}

export async function listReadyOrders(db: Db) {
  const rows = await db.select().from(orders).where(eq(orders.status, 3))
  const result = []
  for (const order of rows) result.push(await getOrder(db, order.id))
  return result.filter(Boolean)
}

export async function riderAccept(
  db: Db,
  orderId: number | string,
  riderId: string,
  opts: OrderActionOptions = {},
) {
  const order = await getOrder(db, orderId)
  if (!order || order.status !== 3) return null
  if (order.riderId && order.riderId !== riderId) return null
  // Rider confirms seal integrity at pickup.
  if (opts.sealConfirmed !== true) return null
  // Cash cap: an admin must settle collected COD before more deliveries are accepted.
  const rider = await db.select().from(ridersTable).where(eq(ridersTable.id, riderId)).then((r) => r[0])
  if (rider && rider.cashInHand >= MAX_RIDER_CASH_IN_HAND) {
    throw new Error('Cash-in-hand limit reached. Ask an admin to settle your cash before accepting more deliveries.')
  }
  const updated = await db
    .update(orders)
    .set({ status: 4, riderId })
    .where(and(eq(orders.id, order.id), eq(orders.status, 3)))
    .returning()
  if (!updated[0]) return null
  await notifyOrderCustomer(db, order.id, 'Out for delivery', 'Your order is on the way.')
  return getOrder(db, order.id)
}

export async function riderAdvance(
  db: Db,
  orderId: number | string,
  riderId: string,
  opts: OrderActionOptions = {},
) {
  const order = await getOrder(db, orderId)
  if (!order || order.status !== 4 || order.riderId !== riderId) return null
  const record = await db.select().from(orders).where(eq(orders.id, order.id)).then((r) => r[0])
  // The 4-digit delivery OTP, stored at checkout, is the proof of delivery.
  if (!record?.deliveryOtp || !opts.otp || record.deliveryOtp !== opts.otp.trim()) return null
  const now = new Date()
  const updated = await db
    .update(orders)
    .set({
      status: 5,
      codCollected: true,
      codCollectedAt: now,
      paymentStatus: 'paid',
      paidAt: now,
    })
    .where(and(eq(orders.id, order.id), eq(orders.status, 4), eq(orders.riderId, riderId)))
    .returning()
  if (!updated[0]) return null
  const payout = record.deliveryPayout
  // The rider now holds the collected cash until an admin settles it.
  await db
    .update(ridersTable)
    .set({
      cashInHand: sql`${ridersTable.cashInHand} + ${order.total}`,
      unpaidEarnings: sql`${ridersTable.unpaidEarnings} + ${payout}`,
      totalEarnings: sql`${ridersTable.totalEarnings} + ${payout}`,
    })
    .where(eq(ridersTable.id, riderId))
  await notifyOrderCustomer(db, order.id, 'Delivered', 'Your order has been delivered.')
  return getOrder(db, order.id)
}



