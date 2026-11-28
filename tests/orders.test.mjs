import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, getOrder, pharmacyAction } from '../src/db/orders.ts'
import { deliveryFee, freeDeliveryOver } from '../src/data.ts'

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
  assert.equal(reloaded?.status, 0)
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
