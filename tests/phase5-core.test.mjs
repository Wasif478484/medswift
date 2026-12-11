import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, listOrdersForPharmacy, pharmacyAction, riderAccept, riderAdvance } from '../src/db/orders.ts'
import { getOffers as searchOffers } from '../src/db/queries.ts'
import { approveQualityClaim, createQualityReport } from '../src/db/quality.ts'
import { orders, pharmacies, riders, stockEntries } from '../src/db/schema.ts'

const newOrder = (db) => createOrder(db, {
  pharmacyId: 'amin', area: 'gulshan', payment: 'cod',
  lines: [{ medicineId: 'panadol-500', qty: 1 }],
})

test('expired stock is excluded from offers and cannot be ordered', async () => {
  const db = await createTestDb()
  const before = (await searchOffers(db, { area: 'gulshan', query: 'panadol' })).length
  await db.update(stockEntries)
    .set({ expiryDate: new Date(Date.now() - 24 * 60 * 60 * 1000) })
    .where(and(eq(stockEntries.pharmacyId, 'amin'), eq(stockEntries.medicineId, 'panadol-500')))

  const after = await searchOffers(db, { area: 'gulshan', query: 'panadol' })
  assert.ok(after.length < before)
  assert.ok(after.every((o) => o.pharmacy.id !== 'amin' || o.medicine.id !== 'panadol-500'))
  await assert.rejects(() => newOrder(db), /stock/i)
})

test('pharmacy queue includes COD pending and paid orders, not cancelled ones', async () => {
  const db = await createTestDb()
  const cod = await newOrder(db)
  const paid = await newOrder(db)
  const cancelled = await newOrder(db)
  await db.update(orders).set({ paymentStatus: 'paid' }).where(eq(orders.id, paid.id))
  await db.update(orders).set({ paymentStatus: 'cancelled' }).where(eq(orders.id, cancelled.id))

  const list = await listOrdersForPharmacy(db, 'amin')
  const ids = list.filter(Boolean).map((o) => o.id)
  assert.ok(ids.includes(cod.id))
  assert.ok(ids.includes(paid.id))
  assert.ok(!ids.includes(cancelled.id))
})

test('ready requires batch number and private packing photo', async () => {
  const db = await createTestDb()
  const order = await newOrder(db)
  await pharmacyAction(db, order.id, 'accept')
  assert.equal(await pharmacyAction(db, order.id, 'ready'), null)
  const ready = await pharmacyAction(db, order.id, 'ready', {
    batchNumber: 'BATCH-42', packingPhotoUrl: 'local:packing.jpg',
  })
  assert.equal(ready?.status, 3)
  assert.equal(ready?.batchNumber, 'BATCH-42')
  assert.equal(ready?.packingPhotoUrl, 'local:packing.jpg')
})

test('rider needs seal confirmation and delivery OTP; earnings accrue once', async () => {
  const db = await createTestDb()
  const order = await newOrder(db)
  await pharmacyAction(db, order.id, 'accept')
  await pharmacyAction(db, order.id, 'ready', { batchNumber: 'B-1', packingPhotoUrl: 'local:b1.jpg' })

  assert.equal(await riderAccept(db, order.id, 'rider-1'), null)
  await db.insert(riders).values({ id: 'rider-1', email: 'rider-1@test', name: 'Rider' })
  await db.update(orders).set({ deliveryPayout: 95 }).where(eq(orders.id, order.id))
  const accepted = await riderAccept(db, order.id, 'rider-1', { sealConfirmed: true })
  assert.equal(accepted?.status, 4)

  assert.equal(await riderAdvance(db, order.id, 'rider-1', { otp: '0000' }), null)
  const [record] = await db.select().from(orders).where(eq(orders.id, order.id))
  const delivered = await riderAdvance(db, order.id, 'rider-1', { otp: record.deliveryOtp })
  assert.equal(delivered?.status, 5)
  const [rider] = await db.select().from(riders).where(eq(riders.id, 'rider-1'))
  assert.equal(rider.unpaidEarnings, 95)
  assert.equal(rider.totalEarnings, 95)
  assert.equal(await riderAdvance(db, order.id, 'rider-1', { otp: record.deliveryOtp }), null)
})

test('three approved quality claims suspend the pharmacy', async () => {
  const db = await createTestDb()
  const order = await newOrder(db)
  for (let i = 0; i < 3; i++) {
    const report = await createQualityReport(db, {
      orderId: order.id,
      customerEmail: 'customer@test',
      pharmacyId: 'amin',
      reason: 'wrong_medicine',
    })
    await approveQualityClaim(db, report.id, 'admin@test')
  }
  await assert.rejects(() => approveQualityClaim(db, 999, 'admin@test'), /not found/i)
  const [store] = await db.select().from(pharmacies).where(eq(pharmacies.id, 'amin'))
  assert.ok(store.qualityStrikes >= 3)
  assert.equal(store.suspended, true)
  const [paid] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.equal(paid.paymentStatus, 'refunded')
  const offers = await searchOffers(db, { area: 'gulshan', query: 'panadol' })
  assert.ok(offers.every((o) => o.pharmacy.id !== 'amin'))
})
