import test from 'node:test'
import assert from 'node:assert/strict'
import { and, eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { getOffers } from '../src/db/queries.ts'
import { offersFor, sortOffers } from '../src/data.ts'
import { pharmacies, stockEntries } from '../src/db/schema.ts'
import { GET as suggest } from '../app/api/medicines/suggest/route.ts'

const key = (o) => [o.medicine.id, o.pharmacy.id]
const available = (o) => o.pharmacy.open && o.pharmacy.verified && o.qty > 0

test('seeded database offers match the prototype for a medicine search', async () => {
  const db = await createTestDb()
  const fromDb = await getOffers(db, { query: 'Panadol', area: 'gulshan' })
  // The prototype still lists the closed Care Pharmacy; live offers must not.
  const fromPrototype = sortOffers(
    offersFor('Panadol', 'gulshan').filter(available),
    'best',
  )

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

test('closed, unverified and out-of-stock entries are excluded', async () => {
  const db = await createTestDb()
  await db.update(pharmacies).set({ open: false }).where(eq(pharmacies.id, 'amin'))
  await db.update(pharmacies).set({ verified: false }).where(eq(pharmacies.id, 'sehat'))
  await db
    .update(stockEntries)
    .set({ qty: 0 })
    .where(
      and(
        eq(stockEntries.pharmacyId, 'dawa'),
        eq(stockEntries.medicineId, 'panadol-500'),
      ),
    )

  const offers = await getOffers(db, { query: 'Panadol 500', area: 'gulshan' })
  assert.deepEqual(offers.map((o) => o.pharmacy.id), ['medplus'])
  assert.ok(offers.every(available))
})

test('LIKE wildcards in a query are literal', async () => {
  const db = await createTestDb()
  assert.deepEqual(await getOffers(db, { query: '%', area: 'gulshan' }), [])
  assert.deepEqual(await getOffers(db, { query: '_', area: 'gulshan' }), [])
})

test('pagination is bounded and stable', async () => {
  const db = await createTestDb()
  const all = await getOffers(db, { area: 'gulshan' })
  const page = await getOffers(db, { area: 'gulshan', limit: 2, offset: 1 })

  assert.deepEqual(page.map(key), all.slice(1, 3).map(key))
  assert.equal((await getOffers(db, { area: 'gulshan', limit: 0 })).length, 1)
  assert.equal(
    (await getOffers(db, { area: 'gulshan', limit: 1000 })).length,
    all.length,
  )
  assert.deepEqual(await getOffers(db, { area: 'gulshan', offset: -5 }), all)
})

test('suggestion endpoint returns a small public catalogue shape', async () => {
  const response = await suggest(new Request('http://localhost/api/medicines/suggest?q=pan'))
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.deepEqual(Object.keys(body), ['suggestions'])
  assert.ok(body.suggestions.length > 0 && body.suggestions.length <= 8)
  for (const item of body.suggestions) {
    assert.deepEqual(Object.keys(item), ['id', 'name', 'brand', 'strength', 'form'])
    assert.match(item.name.toLowerCase(), /pan/)
  }
  assert.deepEqual(
    body.suggestions.map((item) => item.name),
    [...body.suggestions.map((item) => item.name)].sort((a, b) => a.localeCompare(b)),
  )

  for (const q of ['', 'p', '%']) {
    const short = await suggest(
      new Request(`http://localhost/api/medicines/suggest?q=${encodeURIComponent(q)}`),
    )
    assert.deepEqual(await short.json(), { suggestions: [] })
  }
})
