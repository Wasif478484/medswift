import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import {
  createOrder,
  getOrder,
  pharmacyAction,
  riderAccept,
  riderAdvance,
} from '../src/db/orders.ts'
import { orderLines, orders, stockEntries } from '../src/db/schema.ts'
import { deliveryFee } from '../src/data.ts'

const line = (qty, price = 1) => ({ medicineId: 'panadol-500', qty, price })

async function stockAt(db) {
  const rows = await db
    .select()
    .from(stockEntries)
    .where(and(eq(stockEntries.pharmacyId, 'amin'), eq(stockEntries.medicineId, 'panadol-500')))
  return rows[0].qty
}

test('ignores client price and uses the live shelf price', async () => {
  const db = await createTestDb()
  const before = await stockAt(db)
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(2, 1)],
  })
  assert.equal(order.lines[0].price, 145)
  assert.equal(order.total, 2 * 145 + deliveryFee)
  assert.equal(await stockAt(db), before - 2)
})

test('rejects non-positive and non-integer quantities', async () => {
  const db = await createTestDb()
  for (const qty of [0, -1, 1.5]) {
    await assert.rejects(
      () => createOrder(db, { pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(qty)] }),
      /Invalid order line/,
    )
  }
})

test('merges duplicate lines so stock is reserved once', async () => {
  const db = await createTestDb()
  const before = await stockAt(db)
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(1), line(1)],
  })
  assert.equal(order.lines.length, 1)
  assert.equal(order.lines[0].qty, 2)
  assert.equal((await db.select().from(orderLines)).length, 1)
  assert.equal(await stockAt(db), before - 2)
})

test('issues an unguessable tracking token with every order', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(1)],
  })
  assert.match(order.trackToken, /^[a-f0-9]{32}$/)
})

test('rejects illegal order transitions', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(1)],
  })
  assert.equal(await pharmacyAction(db, order.id, 'ready'), null)
  assert.ok(await pharmacyAction(db, order.id, 'accept'))
  assert.equal(await pharmacyAction(db, order.id, 'ready'), null) // packing proof required
  assert.ok(await pharmacyAction(db, order.id, 'ready', { batchNumber: 'B-1', packingPhotoUrl: 'local:b1.jpg' }))
  assert.ok(await pharmacyAction(db, order.id, 'complete'))
  assert.equal(await pharmacyAction(db, order.id, 'accept'), null)
  assert.equal(await pharmacyAction(db, order.id, 'reject'), null)
  assert.equal((await getOrder(db, order.id))?.status, 4)
})

test('rider assignment is enforced on accept and delivery', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [line(1)],
  })
  await pharmacyAction(db, order.id, 'accept')
  await pharmacyAction(db, order.id, 'ready', { batchNumber: 'B-2', packingPhotoUrl: 'local:b2.jpg' })
  assert.equal(await riderAccept(db, order.id, 'rider-1'), null) // seal confirmation required
  const accepted = await riderAccept(db, order.id, 'rider-1', { sealConfirmed: true })
  assert.equal(accepted?.riderId, 'rider-1')
  assert.equal(await riderAccept(db, order.id, 'rider-2', { sealConfirmed: true }), null)
  const [record] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.equal(await riderAdvance(db, order.id, 'rider-2', { otp: record.deliveryOtp }), null)
  assert.equal((await riderAdvance(db, order.id, 'rider-1', { otp: record.deliveryOtp }))?.status, 5)
})

test('invalid input is rejected before a transaction is opened', async () => {
  let opened = false
  const db = { transaction: async () => { opened = true } }
  await assert.rejects(
    () => createOrder(db, { pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [] }),
    /Invalid order/,
  )
  assert.equal(opened, false)
})
