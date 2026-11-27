import { and, eq, sql } from 'drizzle-orm'
import { deliveryFee, freeDeliveryOver } from '../data'
import type { AreaId, PaymentMethod } from '../data'
import { medicines, orderLines, orders, pharmacies, stockEntries } from './schema'
import { getDb } from './client'
import type { Db } from './types'

export interface PlaceOrderLine {
  medicineId: string
  qty: number
  price: number
}

export interface PlaceOrderInput {
  pharmacyId: string
  area: AreaId
  payment: PaymentMethod
  customerEmail?: string | null
  lines: PlaceOrderLine[]
}

export async function createOrder(db: Db, input: PlaceOrderInput) {
  return db.transaction(async (tx) => {
    const subtotal = input.lines.reduce((sum, line) => sum + line.price * line.qty, 0)
    const fee = subtotal >= freeDeliveryOver ? 0 : deliveryFee
    const total = subtotal + fee

    for (const line of input.lines) {
      const stock = await tx
        .select()
        .from(stockEntries)
        .where(
          and(
            eq(stockEntries.pharmacyId, input.pharmacyId),
            eq(stockEntries.medicineId, line.medicineId),
          ),
        )
      if (!stock[0] || stock[0].qty < line.qty) {
        throw new Error(`Insufficient stock for ${line.medicineId}`)
      }
    }

    const [order] = await tx
      .insert(orders)
      .values({
        pharmacyId: input.pharmacyId,
        area: input.area,
        payment: input.payment,
        status: 0,
        subtotal,
        fee,
        total,
        customerEmail: input.customerEmail ?? null,
        orderNumber: 'pending',
      })
      .returning()

    await tx
      .update(orders)
      .set({ orderNumber: `MS-${order.id}` })
      .where(eq(orders.id, order.id))

    await tx.insert(orderLines).values(
      input.lines.map((line) => ({
        orderId: order.id,
        medicineId: line.medicineId,
        qty: line.qty,
        price: line.price,
      })),
    )

    for (const line of input.lines) {
      await tx
        .update(stockEntries)
        .set({ qty: sql`${stockEntries.qty} - ${line.qty}` })
        .where(
          and(
            eq(stockEntries.pharmacyId, input.pharmacyId),
            eq(stockEntries.medicineId, line.medicineId),
          ),
        )
    }

    return getOrder(tx as Db, order.id)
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
    status: order.status,
    subtotal: order.subtotal,
    fee: order.fee,
    total: order.total,
    placedAt: order.placedAt,
    lines: lines.map((row) => ({
      medicine: {
        id: row.medicines.id,
        name: row.medicines.name,
        brand: row.medicines.brand,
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

export async function advanceOrder(db: Db, id: number | string) {
  const order = await getOrder(db, id)
  if (!order) return null
  const next = Math.min(5, order.status + 1)
  await db.update(orders).set({ status: next }).where(eq(orders.id, order.id))
  return getOrder(db, order.id)
}
