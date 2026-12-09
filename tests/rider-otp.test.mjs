import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, pharmacyAction, riderAccept, riderAdvance } from '../src/db/orders.ts'
import { orders, riders } from '../src/db/schema.ts'

async function readyOrder(db) {
  const order = await createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 1 }],
  })
  await pharmacyAction(db, order.id, 'accept')
  const ready = await pharmacyAction(db, order.id, 'ready', {
    batchNumber: 'BATCH-OTP',
    packingPhotoUrl: 'local:otp.jpg',
  })
  assert.equal(ready?.status, 3)
  return order
}

async function statusOf(db, id) {
  const [row] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, id))
  return row.status
}

test('rider accept requires an explicit seal confirmation', async () => {
  const db = await createTestDb()
  const order = await readyOrder(db)

  assert.equal(await riderAccept(db, order.id, 'rider-otp'), null)
  assert.equal(await statusOf(db, order.id), 3)

  const accepted = await riderAccept(db, order.id, 'rider-otp', { sealConfirmed: true })
  assert.equal(accepted?.status, 4)
  assert.equal(accepted?.riderId, 'rider-otp')
})

test('a wrong OTP changes nothing; the correct OTP pays the rider once', async () => {
  const db = await createTestDb()
  const order = await readyOrder(db)
  await db.insert(riders).values({ id: 'rider-otp', email: 'rider-otp@test', name: 'OTP Rider' })
  await db.update(orders).set({ deliveryPayout: 120 }).where(eq(orders.id, order.id))

  const accepted = await riderAccept(db, order.id, 'rider-otp', { sealConfirmed: true })
  assert.equal(accepted?.status, 4)
  const [record] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.match(record.deliveryOtp, /^\d{4}$/)
  const wrong = record.deliveryOtp === '0000' ? '9999' : '0000'

  assert.equal(await riderAdvance(db, order.id, 'rider-otp', { otp: wrong }), null)
  assert.equal(await statusOf(db, order.id), 4)
  let [rider] = await db.select().from(riders).where(eq(riders.id, 'rider-otp'))
  assert.equal(rider.unpaidEarnings, 0)
  assert.equal(rider.totalEarnings, 0)

  // A different rider cannot deliver someone else's order, even with the code.
  assert.equal(await riderAdvance(db, order.id, 'other-rider', { otp: record.deliveryOtp }), null)
  assert.equal(await statusOf(db, order.id), 4)

  const delivered = await riderAdvance(db, order.id, 'rider-otp', { otp: ` ${record.deliveryOtp} ` })
  assert.equal(delivered?.status, 5)
  ;[rider] = await db.select().from(riders).where(eq(riders.id, 'rider-otp'))
  assert.equal(rider.unpaidEarnings, 120)
  assert.equal(rider.totalEarnings, 120)

  assert.equal(await riderAdvance(db, order.id, 'rider-otp', { otp: record.deliveryOtp }), null)
  ;[rider] = await db.select().from(riders).where(eq(riders.id, 'rider-otp'))
  assert.equal(rider.unpaidEarnings, 120)
  assert.equal(rider.totalEarnings, 120)
})
