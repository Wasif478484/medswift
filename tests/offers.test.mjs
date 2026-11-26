import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from '../src/db/test-db.ts'
import { getOffers } from '../src/db/queries.ts'
import { offersFor, sortOffers } from '../src/data.ts'

test('seeded database offers match the prototype for a medicine search', async () => {
  const db = await createTestDb()
  const fromDb = await getOffers(db, { query: 'Panadol', area: 'gulshan' })
  const fromPrototype = sortOffers(offersFor('Panadol', 'gulshan'), 'best')

  assert.equal(fromDb.length, fromPrototype.length)
  assert.deepEqual(
    fromDb.map((o) => ({
      medicine: o.medicine.id,
      pharmacy: o.pharmacy.id,
      price: o.price,
      qty: o.qty,
      expiry: o.expiry,
      distanceKm: o.distanceKm,
      etaMin: o.etaMin,
    })),
    fromPrototype.map((o) => ({
      medicine: o.medicine.id,
      pharmacy: o.pharmacy.id,
      price: o.price,
      qty: o.qty,
      expiry: o.expiry,
      distanceKm: o.distanceKm,
      etaMin: o.etaMin,
    })),
  )
})

test('category filter and sorting work on database offers', async () => {
  const db = await createTestDb()
  const cheapest = await getOffers(db, {
    query: '',
    area: 'dha',
    category: 'Pain & fever',
    sort: 'cheapest',
  })

  assert.ok(cheapest.length > 0)
  assert.ok(
    cheapest.every((o) => o.medicine.category === 'Pain & fever'),
  )
  assert.deepEqual(
    cheapest.map((o) => o.price),
    [...cheapest.map((o) => o.price)].sort((a, b) => a - b),
  )
})
