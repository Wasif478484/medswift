import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, pharmacyAction } from '../src/db/orders.ts'
import { cancelOrder } from '../src/db/cancellation.ts'
import { auditLog, inventoryMovements, orders, stockEntries } from '../src/db/schema.ts'

const cancel = (db, orderId) =>
  cancelOrder(db, { orderId, actorEmail: 'buyer@example.com', actorRole: 'customer' })

async function stockAt(db, pharmacyId = 'amin') {
  const rows = await db
    .select()
    .from(stockEntries)
    .where(and(eq(stockEntries.pharmacyId, pharmacyId), eq(stockEntries.medicineId, 'panadol-500')))
  return rows[0].qty
}

async function place(db, qty = 2) {
  return createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty }],
  })
}

test('cancel restores stock and writes one movement plus one audit entry', async () => {
  const db = await createTestDb()
  const before = await stockAt(db)
  const order = await place(db)
  assert.equal(await stockAt(db), before - 2)

  const result = await cancel(db, order.id)
  assert.equal(result.refundPending, false)
  assert.equal(await stockAt(db), before)

  const movements = await db
    .select()
    .from(inventoryMovements)
    .where(eq(inventoryMovements.orderId, order.id))
  assert.equal(movements.length, 1)
  assert.equal(movements[0].delta, 2)
  assert.equal(movements[0].reason, 'order_cancelled')

  const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, String(order.id)))
  assert.equal(audit.length, 1)
  assert.equal(audit[0].action, 'orderCancelled')
  assert.equal(audit[0].entityType, 'order')
  assert.equal(audit[0].metadata?.refundPending, false)
})

test('unpaid order becomes cancelled', async () => {
  const db = await createTestDb()
  const order = await place(db)
  await cancel(db, order.id)
  const row = (await db.select().from(orders).where(eq(orders.id, order.id)))[0]
  assert.equal(row.paymentStatus, 'cancelled')
  assert.equal(row.cancellationReason, 'Cancelled by customer')
  assert.ok(row.cancelledAt)
})

test('paid order becomes refund_pending instead of claiming a refund', async () => {
  const db = await createTestDb()
  const order = await place(db)
  await db.update(orders).set({ paymentStatus: 'paid' }).where(eq(orders.id, order.id))

  const result = await cancel(db, order.id)
  assert.equal(result.refundPending, true)
  const row = (await db.select().from(orders).where(eq(orders.id, order.id)))[0]
  assert.equal(row.paymentStatus, 'refund_pending')

  const audit = await db.select().from(auditLog).where(eq(auditLog.entityId, String(order.id)))
  assert.equal(audit[0].metadata?.refundPending, true)
})

test('second cancel throws and does not restock twice', async () => {
  const db = await createTestDb()
  const before = await stockAt(db)
  const order = await place(db)
  await cancel(db, order.id)
  await assert.rejects(() => cancel(db, order.id), /Order cannot be cancelled/)
  assert.equal(await stockAt(db), before)
})

test('cannot cancel once the order moved past pending/placed', async () => {
  const db = await createTestDb()
  const order = await place(db)
  assert.ok(await pharmacyAction(db, order.id, 'accept'))
  await assert.rejects(() => cancel(db, order.id), /Order cannot be cancelled/)
})
