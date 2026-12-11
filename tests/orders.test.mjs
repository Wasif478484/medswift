import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq, ne } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, getOrder, pharmacyAction } from '../src/db/orders.ts'
import { stockEntries } from '../src/db/schema.ts'
import { deliveryFee, freeDeliveryOver } from '../src/data.ts'

async function qtyAt(db, pharmacyId) {
  const rows = await db
    .select()
    .from(stockEntries)
    .where(and(eq(stockEntries.pharmacyId, pharmacyId), eq(stockEntries.medicineId, 'panadol-500')))
  return rows[0]?.qty ?? 0
}

async function totalQty(db) {
  const rows = await db.select().from(stockEntries).where(eq(stockEntries.medicineId, 'panadol-500'))
  return rows.reduce((sum, row) => sum + row.qty, 0)
}

test('places an order, reserves stock and returns a sequential number', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
  })

  assert.match(order.orderNumber, /^MS-\d+$/)
  const line = order.lines.find((item) => item.medicine.id === 'panadol-500')
  assert.equal(line?.qty, 2)

  const reloaded = await getOrder(db, order.id)
  assert.equal(reloaded?.status, 1)
  assert.equal(reloaded?.total, 2 * 145 + deliveryFee)
})

test('rejects an order when stock is insufficient', async () => {
  const db = await createTestDb()
  await assert.rejects(
    () =>
      createOrder(db, {
        pharmacyId: 'amin',
        area: 'gulshan',
        payment: 'cod',
        lines: [{ medicineId: 'panadol-500', qty: 100000, price: 145 }],
      }),
    /stock/i,
  )
})

test('reject re-routes the order instead of deleting it', async () => {
  const db = await createTestDb()
  const order = await createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
  })
  const rerouted = await pharmacyAction(db, order.id, 'reject')
  assert.ok(rerouted)
  assert.equal(rerouted.rerouted, true)
  assert.notEqual(rerouted.pharmacy?.id, 'amin')
  assert.equal(rerouted.status, 1)
})

test('re-route restores rejecting stock and reserves it at the new pharmacy', async () => {
  const db = await createTestDb()
  const before = await qtyAt(db, 'amin')
  const stockBefore = new Map(
    (await db.select().from(stockEntries).where(eq(stockEntries.medicineId, 'panadol-500')))
      .map((row) => [row.pharmacyId, row.qty]),
  )
  const order = await createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
  })
  const reservedTotal = await totalQty(db)
  assert.equal(await qtyAt(db, 'amin'), before - 2)

  const rerouted = await pharmacyAction(db, order.id, 'reject')
  const newId = rerouted.pharmacy?.id
  assert.ok(newId && newId !== 'amin')
  assert.equal(await qtyAt(db, 'amin'), before)
  assert.equal(await qtyAt(db, newId), stockBefore.get(newId) - 2)
  assert.equal(await totalQty(db), reservedTotal)
  assert.equal(rerouted.status, 1)
  assert.equal(rerouted.rerouted, true)
  assert.equal(rerouted.lines.length, 1)
  assert.equal(rerouted.lines[0].qty, 2)
})

test('re-route with no eligible pharmacy keeps the order and restores stock', async () => {
  const db = await createTestDb()
  await db
    .delete(stockEntries)
    .where(and(eq(stockEntries.medicineId, 'panadol-500'), ne(stockEntries.pharmacyId, 'amin')))
  const before = await qtyAt(db, 'amin')
  const order = await createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 2, price: 145 }],
  })
  assert.equal(await qtyAt(db, 'amin'), before - 2)

  const result = await pharmacyAction(db, order.id, 'reject')
  assert.equal(result.pharmacy?.id, 'amin')
  assert.equal(result.status, 0)
  assert.equal(result.rerouted, true)
  assert.equal(await qtyAt(db, 'amin'), before)
  assert.equal(await totalQty(db), before)
  assert.ok(await getOrder(db, order.id))
})
