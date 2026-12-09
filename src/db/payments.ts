import { and, eq, lt, sql } from 'drizzle-orm'
import { inventoryMovements, orderLines, orders, stockEntries } from './schema'
import type { Db } from './types'

// Release stock held by unpaid checkouts whose 15-minute reservation elapsed.
// The conditional UPDATE inside the transaction makes each order release exactly once.
export async function releaseExpiredReservations(db: Db, now = new Date()): Promise<number> {
  const candidates = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.paymentStatus, 'pending_payment'), lt(orders.reservationExpiresAt, now)))
    .limit(25)

  let released = 0
  for (const candidate of candidates) {
    const didRelease = await db.transaction(async (tx) => {
      const [expired] = await tx
        .update(orders)
        .set({
          paymentStatus: 'failed',
          cancellationReason: 'Payment reservation expired',
          cancelledAt: now,
        })
        .where(
          and(
            eq(orders.id, candidate.id),
            eq(orders.paymentStatus, 'pending_payment'),
            lt(orders.reservationExpiresAt, now),
          ),
        )
        .returning()
      if (!expired) return false

      const lines = await tx.select().from(orderLines).where(eq(orderLines.orderId, expired.id))
      for (const line of lines) {
        await tx
          .update(stockEntries)
          .set({ qty: sql`${stockEntries.qty} + ${line.qty}` })
          .where(
            and(
              eq(stockEntries.pharmacyId, expired.pharmacyId),
              eq(stockEntries.medicineId, line.medicineId),
            ),
          )
        await tx.insert(inventoryMovements).values({
          pharmacyId: expired.pharmacyId,
          medicineId: line.medicineId,
          delta: line.qty,
          reason: 'reservation_expired',
          orderId: expired.id,
        })
      }
      return true
    })
    if (didRelease) released += 1
  }
  return released
}
