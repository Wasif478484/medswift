import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { parseStockCsv } from '../app/pharmacy/actions.ts'
import { createTestDb } from '../src/db/test-db.ts'
import { createOrder, pharmacyAction } from '../src/db/orders.ts'
import { getOffers } from '../src/db/queries.ts'
import { orders, stockEntries } from '../src/db/schema.ts'

const place = (db) =>
  createOrder(db, {
    pharmacyId: 'amin',
    area: 'gulshan',
    payment: 'cod',
    lines: [{ medicineId: 'panadol-500', qty: 1 }],
  })

const statusOf = async (db, id) =>
  (await db.select().from(orders).where(eq(orders.id, id)))[0].status

test('ready transition needs a batch number and a packing photo reference', async () => {
  const db = await createTestDb()
  const order = await place(db)
  await pharmacyAction(db, order.id, 'accept')

  assert.equal(await pharmacyAction(db, order.id, 'ready'), null)
  assert.equal(
    await pharmacyAction(db, order.id, 'ready', { batchNumber: '   ', packingPhotoUrl: 'local:p.jpg' }),
    null,
  )
  assert.equal(
    await pharmacyAction(db, order.id, 'ready', { batchNumber: 'B-1', packingPhotoUrl: '' }),
    null,
  )
  assert.equal(await statusOf(db, order.id), 2)

  const ready = await pharmacyAction(db, order.id, 'ready', {
    batchNumber: 'B-1',
    packingPhotoUrl: 'local:p.jpg',
  })
  assert.equal(ready?.status, 3)
  assert.equal(ready?.batchNumber, 'B-1')
  assert.equal(ready?.packingPhotoUrl, 'local:p.jpg')
})

test('rejection reason is stored when the order cannot be re-routed', async () => {
  const db = await createTestDb()
  const order = await place(db)
  // No alternative has stock, so the reject lands in the held branch.
  await db.update(stockEntries).set({ qty: 0 }).where(eq(stockEntries.medicineId, 'panadol-500'))

  const rejected = await pharmacyAction(db, order.id, 'reject', {
    rejectionReason: 'Out of stock',
  })
  assert.ok(rejected)
  const [row] = await db.select().from(orders).where(eq(orders.id, order.id))
  assert.equal(row.cancellationReason, 'Out of stock')
})

test('expired stock is absent from offers', async () => {
  const db = await createTestDb()
  const search = () =>
    getOffers(db, { area: 'gulshan', query: 'panadol' }).then((offers) =>
      offers.filter((o) => o.pharmacy.id === 'amin' && o.medicine.id === 'panadol-500'),
    )
  assert.ok((await search()).length > 0)

  await db
    .update(stockEntries)
    .set({ expiryDate: new Date(Date.now() - 86_400_000) })
    .where(eq(stockEntries.medicineId, 'panadol-500'))
  assert.equal((await search()).length, 0)
})

test('CSV parser keeps quoted commas, escaped quotes and CRLF rows', async () => {
  const rows = await parseStockCsv(
    '\uFEFFmedicineId,qty,price,expiryDate\r\n"pan,adol",2,145,2027-03-01\r\ncalpol,1,165,"say ""hi"""\r\n',
  )
  assert.deepEqual(rows, [
    ['medicineId', 'qty', 'price', 'expiryDate'],
    ['pan,adol', '2', '145', '2027-03-01'],
    ['calpol', '1', '165', 'say "hi"'],
  ])
})
