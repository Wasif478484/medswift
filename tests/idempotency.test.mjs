import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { POST } from '../app/api/orders/route.ts'
import { getDb } from '../src/db/client.ts'
import { placeOrderOnce } from '../src/db/orders.ts'
import { createTestDb } from '../src/db/test-db.ts'
import { idempotencyKeys, orderLines, orders, stockEntries } from '../src/db/schema.ts'

async function stockAtAmin() {
  const db = await getDb()
  const rows = await db
    .select()
    .from(stockEntries)
    .where(and(eq(stockEntries.pharmacyId, 'amin'), eq(stockEntries.medicineId, 'panadol-500')))
  return rows[0].qty
}

async function countRows(table) {
  return (await (await getDb()).select().from(table)).length
}

const GUEST_COOKIE = 'medswift_guest=0123456789abcdef0123456789abcdef'

function orderBody(overrides = {}) {
  return {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    customerEmail: 'victim@example.com',
    deliveryAddress: { addressLine: 'Block 6, Gulshan-e-Iqbal', area: 'gulshan', recipientName: 'Test', phone: '03000000000' },
    lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
    ...overrides,
  }
}

function requestWithBody(key, body, cookie = GUEST_COOKIE) {
  return new Request('http://localhost/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotency-Key': key } : {}),
      Cookie: cookie,
    },
    body: JSON.stringify(body),
  })
}

function request(key) {
  return requestWithBody(key, orderBody())
}

test('replaying a checkout key returns the same order without a second stock decrement', async () => {
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)
  const beforeLines = await countRows(orderLines)

  const first = await POST(request('idem-test-sequential'))
  const firstOrder = await first.json()
  const replay = await POST(request('idem-test-sequential'))
  const replayedOrder = await replay.json()

  assert.equal(first.status, 200)
  assert.equal(replay.status, 200)
  assert.equal(replayedOrder.id, firstOrder.id)
  assert.equal(replayedOrder.orderNumber, firstOrder.orderNumber)
  assert.equal(replayedOrder.trackToken, firstOrder.trackToken)
  assert.equal(replayedOrder.total, firstOrder.total)
  assert.equal(await countRows(orders), beforeOrders + 1)
  assert.equal(await countRows(orderLines), beforeLines + 1)
  assert.equal(await stockAtAmin(), beforeStock - 2)

  const saved = (await (await getDb()).select().from(orders)).at(-1)
  assert.notEqual(saved.customerEmail, 'victim@example.com')
})

test('concurrent replay of one checkout key creates a single order', async () => {
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)
  const beforeLines = await countRows(orderLines)

  const [first, second] = await Promise.all([
    POST(request('idem-test-concurrent')),
    POST(request('idem-test-concurrent')),
  ])
  const [firstOrder, secondOrder] = await Promise.all([first.json(), second.json()])

  assert.equal(secondOrder.id, firstOrder.id)
  assert.equal(secondOrder.orderNumber, firstOrder.orderNumber)
  assert.equal(secondOrder.trackToken, firstOrder.trackToken)
  assert.equal(await countRows(orders), beforeOrders + 1)
  assert.equal(await countRows(orderLines), beforeLines + 1)
  assert.equal(await stockAtAmin(), beforeStock - 2)
})

test('idempotency keys are isolated by caller, not shared across guests', async () => {
  const key = 'idem-test-caller-isolation'
  const otherCookie = 'medswift_guest=fedcba9876543210fedcba9876543210'
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)

  const first = await POST(requestWithBody(key, orderBody(), GUEST_COOKIE))
  const firstOrder = await first.json()
  const second = await POST(requestWithBody(key, orderBody(), otherCookie))
  const secondOrder = await second.json()

  assert.equal(first.status, 200)
  assert.equal(second.status, 200)
  assert.notEqual(secondOrder.id, firstOrder.id)
  assert.notEqual(secondOrder.orderNumber, firstOrder.orderNumber)
  assert.notEqual(secondOrder.trackToken, firstOrder.trackToken)
  assert.equal(await countRows(orders), beforeOrders + 2)
  assert.equal(await stockAtAmin(), beforeStock - 4)
})

test('same key with a different body returns 409 without extra order or stock', async () => {
  const key = 'idem-test-body-mismatch'
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)

  const first = await POST(request(key))
  assert.equal(first.status, 200)
  const afterFirstStock = await stockAtAmin()
  const afterFirstOrders = await countRows(orders)
  assert.equal(afterFirstStock, beforeStock - 2)
  assert.equal(afterFirstOrders, beforeOrders + 1)

  const conflict = await POST(
    requestWithBody(
      key,
      orderBody({ lines: [{ medicineId: 'panadol-500', qty: 3, price: 145 }] }),
      GUEST_COOKIE,
    ),
  )
  const conflictBody = await conflict.json()

  assert.equal(conflict.status, 409)
  assert.equal(conflictBody.error, 'Idempotency key reused with a different request')
  assert.equal(await countRows(orders), afterFirstOrders)
  assert.equal(await stockAtAmin(), afterFirstStock)
})

test('client customerEmail in body is ignored on create and replay', async () => {
  const key = 'idem-test-customer-email-ignored'
  const first = await POST(requestWithBody(key, orderBody({ customerEmail: 'victim@example.com' }), GUEST_COOKIE))
  const firstOrder = await first.json()
  const replay = await POST(requestWithBody(key, orderBody({ customerEmail: 'attacker@example.com' }), GUEST_COOKIE))
  const replayedOrder = await replay.json()

  assert.equal(first.status, 200)
  assert.equal(replay.status, 200)
  assert.equal(replayedOrder.id, firstOrder.id)

  const saved = await (await getDb()).select().from(orders).where(eq(orders.id, firstOrder.id)).then((r) => r[0])
  assert.notEqual(saved.customerEmail, 'victim@example.com')
  assert.notEqual(saved.customerEmail, 'attacker@example.com')
})

test('client price in body is ignored; replay can change it without changing the order', async () => {
  const key = 'idem-test-price-ignored'
  const first = await POST(
    requestWithBody(key, orderBody({ lines: [{ medicineId: 'panadol-500', qty: 2, price: 1 }] }), GUEST_COOKIE),
  )
  const firstOrder = await first.json()
  const replay = await POST(
    requestWithBody(key, orderBody({ lines: [{ medicineId: 'panadol-500', qty: 2, price: 999999 }] }), GUEST_COOKIE),
  )
  const replayedOrder = await replay.json()

  assert.equal(first.status, 200)
  assert.equal(replay.status, 200)
  assert.equal(firstOrder.subtotal, 290)
  assert.equal(replayedOrder.id, firstOrder.id)
  assert.equal(replayedOrder.total, firstOrder.total)
})

test('no-key checkout always creates a separate order', async () => {
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)

  const first = await POST(requestWithBody(null, orderBody(), GUEST_COOKIE))
  const firstOrder = await first.json()
  const second = await POST(requestWithBody(null, orderBody(), GUEST_COOKIE))
  const secondOrder = await second.json()

  assert.equal(first.status, 200)
  assert.equal(second.status, 200)
  assert.notEqual(secondOrder.id, firstOrder.id)
  assert.equal(await countRows(orders), beforeOrders + 2)
  assert.equal(await stockAtAmin(), beforeStock - 4)
})

test('placeOrderOnce persists replay across calls on the same durable DB', async () => {
  const testDb = await createTestDb()
  const match = and(eq(stockEntries.pharmacyId, 'amin'), eq(stockEntries.medicineId, 'panadol-500'))
  const beforeStock = await testDb.select().from(stockEntries).where(match).then((r) => r[0].qty)
  const beforeOrders = await testDb.select().from(orders).then((r) => r.length)
  const beforeLines = await testDb.select().from(orderLines).then((r) => r.length)
  const args = {
    callerScope: 'restart-test',
    key: 'same-checkout',
    requestHash: 'same-request-hash',
    input: {
      pharmacyId: 'amin',
      area: 'gulshan',
      payment: 'cod',
      customerEmail: null,
      lines: [{ medicineId: 'panadol-500', qty: 2 }],
    },
  }

  // No process memory is involved; a restarted serverless instance shares this durable key row.
  const first = await placeOrderOnce(testDb, args)
  const replay = await placeOrderOnce(testDb, args)

  assert.equal(replay.id, first.id)
  assert.equal(replay.orderNumber, first.orderNumber)
  assert.equal(replay.trackToken, first.trackToken)
  assert.equal(await testDb.select().from(orders).then((r) => r.length), beforeOrders + 1)
  assert.equal(await testDb.select().from(orderLines).then((r) => r.length), beforeLines + 1)
  assert.equal(await testDb.select().from(stockEntries).where(match).then((r) => r[0].qty), beforeStock - 2)

  const keyRow = await testDb.select().from(idempotencyKeys).where(eq(idempotencyKeys.key, args.key)).then((r) => r[0])
  assert.equal(keyRow.callerScope, args.callerScope)
  assert.equal(keyRow.requestHash, args.requestHash)
  assert.equal(keyRow.orderId, first.id)
  assert.equal(keyRow.expiresAt.getTime() - keyRow.createdAt.getTime(), 5 * 60 * 1000)
})

test('expired matching key returns Idempotency key expired without creating duplicate', async () => {
  const key = 'idem-test-expired'
  const beforeStock = await stockAtAmin()
  const beforeOrders = await countRows(orders)

  const first = await POST(request(key))
  assert.equal(first.status, 200)
  const afterFirstStock = await stockAtAmin()
  const afterFirstOrders = await countRows(orders)
  assert.equal(afterFirstStock, beforeStock - 2)
  assert.equal(afterFirstOrders, beforeOrders + 1)

  const db = await getDb()
  await db
    .update(idempotencyKeys)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(idempotencyKeys.key, key))

  const expired = await POST(request(key))
  const expiredBody = await expired.json()

  assert.equal(expired.status, 400)
  assert.equal(expiredBody.error, 'Idempotency key expired')
  assert.equal(await countRows(orders), afterFirstOrders)
  assert.equal(await stockAtAmin(), afterFirstStock)
})
