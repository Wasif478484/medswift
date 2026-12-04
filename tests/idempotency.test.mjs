import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { POST } from '../app/api/orders/route.ts'
import { getDb } from '../src/db/client.ts'
import { orderLines, orders, stockEntries } from '../src/db/schema.ts'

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

function request(key) {
  return new Request('http://localhost/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
      Cookie: 'medswift_guest=0123456789abcdef0123456789abcdef',
    },
    body: JSON.stringify({
      pharmacyId: 'amin',
      area: 'gulshan',
      payment: 'cod',
      customerEmail: 'victim@example.com',
      lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
    }),
  })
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

  const [first, second] = await Promise.all([
    POST(request('idem-test-concurrent')),
    POST(request('idem-test-concurrent')),
  ])
  const [firstOrder, secondOrder] = await Promise.all([first.json(), second.json()])

  assert.equal(secondOrder.id, firstOrder.id)
  assert.equal(await countRows(orders), beforeOrders + 1)
  assert.equal(await stockAtAmin(), beforeStock - 2)
})
