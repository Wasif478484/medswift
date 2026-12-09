import { and, eq, isNull, lte, sql } from 'drizzle-orm'
import { auditLog, inventoryMovements, orderLines, orders, stockEntries } from './schema'
import type { Db } from './types'

export interface CancelOrderInput {
  orderId: number
  actorEmail: string | null
  actorRole: string | null
}

export async function cancelOrder(db: Db, input: CancelOrderInput) {
  return db.transaction(async (tx) => {
    // The conditional UPDATE is the lock: a second cancel (or a late payment) cannot restock twice.
    const [cancelled] = await tx
      .update(orders)
      .set({
        cancellationReason: 'Cancelled by customer',
        cancelledAt: new Date(),
        // Atomic because a payment webhook may mark the row paid mid-cancel.
        paymentStatus: sql`CASE WHEN ${orders.paymentStatus} = 'paid' THEN 'refund_pending' ELSE 'cancelled' END`,
      })
      .where(
        and(eq(orders.id, input.orderId), isNull(orders.cancellationReason), lte(orders.status, 1)),
      )
      .returning()
    if (!cancelled) throw new Error('Order cannot be cancelled')

    // refund_pending only flags the provider workflow; nothing here claims a refund happened.
    const refundPending = cancelled.paymentStatus === 'refund_pending'
    const lines = await tx.select().from(orderLines).where(eq(orderLines.orderId, cancelled.id))
    for (const line of lines) {
      await tx
        .update(stockEntries)
        .set({ qty: sql`${stockEntries.qty} + ${line.qty}` })
        .where(
          and(
            eq(stockEntries.pharmacyId, cancelled.pharmacyId),
            eq(stockEntries.medicineId, line.medicineId),
          ),
        )
      await tx.insert(inventoryMovements).values({
        pharmacyId: cancelled.pharmacyId,
        medicineId: line.medicineId,
        delta: line.qty,
        reason: 'order_cancelled',
        actorEmail: input.actorEmail,
        orderId: cancelled.id,
      })
    }

    await tx.insert(auditLog).values({
      actorEmail: input.actorEmail,
      actorRole: input.actorRole,
      action: 'orderCancelled',
      entityType: 'order',
      entityId: String(cancelled.id),
      metadata: { refundPending },
    })

    return { refundPending }
  })
}
