import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, pharmacyAction, riderAccept, riderAdvance } from '../src/db/orders.ts'
import { getRider, settleRiderCash } from '../src/db/riders.ts'
import { auditLog, orders, riders } from '../src/db/schema.ts'
import { MAX_RIDER_CASH_IN_HAND } from '../src/pricing.ts'

async function readyOrder(db) {
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [{ medicineId: 'panadol-500', qty: 1 }],
  })
  await pharmacyAction(db, order.id, 'accept')
  await pharmacyAction(db, order.id, 'ready', { batchNumber: 'B-1', packingPhotoUrl: 'local:b1.jpg' })
  return order
}

test('delivery OTP collects COD cash and earns the rider payout', async () => {
  const db = await createTestDb()
  await db.insert(riders).values({ id: 'rider-1', email: 'r1@test', name: 'Rider' })
  const order = await readyOrder(db)
  await db.update(orders).set({ deliveryPayout: 90 }).where(eq(orders.id, order.id))

  assert.ok(await riderAccept(db, order.id, 'rider-1', { sealConfirmed: true }))
  const [row] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.ok(await riderAdvance(db, order.id, 'rider-1', { otp: row.deliveryOtp }))

  const [delivered] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.equal(delivered.codCollected, true)
  assert.ok(delivered.codCollectedAt)
  assert.equal(delivered.paymentStatus, 'paid')
  assert.ok(delivered.paidAt)
  const rider = await getRider(db, 'rider-1')
  assert.equal(rider.cashInHand, delivered.total)
  assert.equal(rider.unpaidEarnings, 90)
  assert.equal(rider.totalEarnings, 90)
})

test('rider cash cap blocks accept until an admin settles', async () => {
  const db = await createTestDb()
  await db.insert(riders).values({ id: 'rider-1', email: 'r1@test', name: 'Rider', cashInHand: MAX_RIDER_CASH_IN_HAND })
  const order = await readyOrder(db)

  await assert.rejects(
    () => riderAccept(db, order.id, 'rider-1', { sealConfirmed: true }),
    /Cash-in-hand limit/,
  )

  const result = await settleRiderCash(db, 'rider-1', 'admin@test')
  assert.equal(result.settled, MAX_RIDER_CASH_IN_HAND)
  assert.equal((await getRider(db, 'rider-1')).cashInHand, 0)
  const audit = await db.select().from(auditLog).where(eq(auditLog.action, 'riderCashSettled'))
  assert.equal(audit.length, 1)
  assert.equal(audit[0].actorEmail, 'admin@test')

  assert.ok(await riderAccept(db, order.id, 'rider-1', { sealConfirmed: true }))
})
