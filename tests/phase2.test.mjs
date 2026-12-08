import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { getMedicineDetail, getOffers } from '../src/db/queries.ts'
import { pharmacies, searchMisses } from '../src/db/schema.ts'
import { calculatePromoDiscount } from '../src/promo.ts'
import { GET as getOffersApi } from '../app/api/offers/route.ts'

test('getOffers filters by pharmacyId and excludes suspended pharmacies', async () => {
  const db = await createTestDb()

  const aminOnly = await getOffers(db, { area: 'gulshan', pharmacyId: 'amin' })
  assert.ok(aminOnly.length > 0)
  assert.ok(aminOnly.every((o) => o.pharmacy.id === 'amin'))

  await db.update(pharmacies).set({ suspended: true }).where(eq(pharmacies.id, 'amin'))
  const afterSuspend = await getOffers(db, { area: 'gulshan', pharmacyId: 'amin' })
  assert.deepEqual(afterSuspend, [])
})

test('offers API supports pharmacy query parameter', async () => {
  const res = await getOffersApi(new Request('http://localhost/api/offers?area=gulshan&pharmacy=sehat'))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(Array.isArray(body) && body.length > 0)
  assert.ok(body.every((o) => o.pharmacy.id === 'sehat'))
})

test('zero-result searches are logged to search_misses', async () => {
  const db = await createTestDb()
  const empty = await getOffers(db, { query: 'NonExistentMedXYZ', area: 'dha' })
  assert.deepEqual(empty, [])

  const rows = await db.select().from(searchMisses)
  assert.ok(rows.some((r) => r.query === 'NonExistentMedXYZ' && r.area === 'dha'))
})

test('getMedicineDetail returns full info and active non-suspended pharmacy offers', async () => {
  const db = await createTestDb()
  await db.update(pharmacies).set({ suspended: true }).where(eq(pharmacies.id, 'sehat'))

  const detail = await getMedicineDetail(db, 'panadol-500', 'gulshan')
  assert.ok(detail)
  assert.equal(detail.medicine.id, 'panadol-500')
  assert.equal(detail.medicine.salt, 'Paracetamol')
  assert.ok(detail.offers.length > 0)
  assert.ok(detail.offers.every((o) => o.pharmacy.id !== 'sehat' && o.pharmacy.open && o.pharmacy.verified))

  const missing = await getMedicineDetail(db, 'does-not-exist', 'gulshan')
  assert.equal(missing, null)
})

test('calculatePromoDiscount enforces percent cap, minOrder, active, and expiry', () => {
  const now = new Date('2026-12-08T12:00:00Z')
  assert.deepEqual(
    calculatePromoDiscount(
      { discountType: 'percent', discountValue: 20, maxDiscount: 200, minOrder: 500, active: true, expiresAt: null },
      1500,
      now,
    ),
    { ok: true, discount: 200 },
  )
  assert.deepEqual(
    calculatePromoDiscount(
      { discountType: 'fixed', discountValue: 150, maxDiscount: null, minOrder: 500, active: true, expiresAt: null },
      300,
      now,
    ),
    { ok: false, error: 'Minimum order of Rs 500 required' },
  )
  assert.deepEqual(
    calculatePromoDiscount(
      { discountType: 'fixed', discountValue: 100, maxDiscount: null, minOrder: null, active: false, expiresAt: null },
      500,
      now,
    ),
    { ok: false, error: 'Promo code is no longer active' },
  )
  assert.deepEqual(
    calculatePromoDiscount(
      { discountType: 'fixed', discountValue: 100, maxDiscount: null, minOrder: null, active: true, expiresAt: new Date('2026-12-01T00:00:00Z') },
      500,
      now,
    ),
    { ok: false, error: 'Promo code has expired' },
  )
})
