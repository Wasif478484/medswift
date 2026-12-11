import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder } from '../src/db/orders.ts'
import { releaseExpiredReservations } from '../src/db/payments.ts'
import { inventoryMovements, orders, stockEntries } from '../src/db/schema.ts'
import { verifySafepayWebhook } from '../src/payments/safepay.ts'

const payload = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded', data: { tracker: { token: 'track_1' } } })

test('webhook signatures are verified in constant-time helpers', () => {
  const secret = 'whsec_test'
  const sha512 = createHmac('sha512', secret).update(payload).digest('hex')
  const sha256 = createHmac('sha256', secret).update(payload).digest('hex')
  assert.equal(verifySafepayWebhook(payload, sha512, secret), true) // documented Safepay algorithm
  assert.equal(verifySafepayWebhook(payload, sha256, secret), true) // brief-specified algorithm
  assert.equal(verifySafepayWebhook(payload, sha512.slice(0, -2) + '00', secret), false)
  assert.equal(verifySafepayWebhook(payload, sha512, ''), false)
  assert.equal(verifySafepayWebhook(payload, null, secret), false)
  assert.equal(verifySafepayWebhook('not json', sha512, secret), false)
})

test('expired unpaid reservations release stock exactly once', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [{ medicineId: 'panadol-500', qty: 2 }],
  })
  const qty = async () => (await db.select().from(stockEntries)
    .where(and(eq(stockEntries.pharmacyId, 'amin'), eq(stockEntries.medicineId, 'panadol-500'))))[0].qty
  const afterOrder = await qty()

  // Simulate an abandoned online payment: COD orders are not reservation-held.
  await db.update(orders)
    .set({ reservationExpiresAt: new Date(Date.now() - 60_000), paymentStatus: 'pending_payment' })
    .where(eq(orders.id, order.id))
  assert.equal(await releaseExpiredReservations(db), 1)
  assert.equal(await qty(), afterOrder + 2)
  const [row] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.equal(row.paymentStatus, 'failed')
  assert.equal(row.cancellationReason, 'Payment reservation expired')
  const movements = await db.select().from(inventoryMovements).where(eq(inventoryMovements.orderId, order.id))
  assert.equal(movements.length, 1)
  assert.equal(movements[0].delta, 2)
  assert.equal(movements[0].reason, 'reservation_expired')

  // Second sweep must not double-restock.
  assert.equal(await releaseExpiredReservations(db), 0)
  assert.equal(await qty(), afterOrder + 2)
})

test('paid or unexpired orders are never released', async () => {
  const db = await createTestDb()
  const future = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [{ medicineId: 'panadol-500', qty: 1 }],
  })
  const paid = await createOrder(db, {
    pharmacyId: 'amin', area: 'gulshan', payment: 'cod', lines: [{ medicineId: 'panadol-500', qty: 1 }],
  })
  await db.update(orders)
    .set({ reservationExpiresAt: new Date(Date.now() - 60_000), paymentStatus: 'paid' })
    .where(eq(orders.id, paid.id))

  assert.equal(await releaseExpiredReservations(db), 0)
  const [futureRow] = await db.select().from(orders).where(eq(orders.id, future.id))
  const [paidRow] = await db.select().from(orders).where(eq(orders.id, paid.id))
  assert.equal(futureRow.paymentStatus, 'cod_pending')
  assert.equal(paidRow.paymentStatus, 'paid')
})
