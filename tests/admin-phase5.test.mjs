import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { approveQualityClaim } from '../src/db/quality.ts'
import {
  addPromo,
  expirePromo,
  parsePromoInput,
  togglePromo,
} from '../src/db/admin.ts'
import {
  getAdminAnalytics,
  getAdminPayouts,
  settlePharmacyPayout,
  settleRiderPayout,
} from '../src/db/analytics.ts'
import {
  auditLog,
  orders,
  pharmacies,
  promoCodes,
  qualityReports,
  riders,
  searchMisses,
} from '../src/db/schema.ts'

test('approving three claims suspends the pharmacy and writes audits', async () => {
  const db = await createTestDb()
  for (let i = 0; i < 3; i++) {
    const [report] = await db
      .insert(qualityReports)
      .values({ pharmacyId: 'amin', reason: 'wrong_medicine' })
      .returning()
    await approveQualityClaim(db, report.id, 'admin@test')
  }
  const [store] = await db.select().from(pharmacies).where(eq(pharmacies.id, 'amin'))
  assert.equal(store.qualityStrikes, 3)
  assert.equal(store.suspended, true)
  const audits = await db.select().from(auditLog).where(eq(auditLog.action, 'qualityClaimApproved'))
  assert.equal(audits.length, 3)
})

test('promo helpers validate and create, toggle, expire codes', async () => {
  assert.throws(
    () => parsePromoInput({ code: 'BAD', discountType: 'percent', discountValue: 101 }),
    /100/,
  )
  assert.throws(
    () => parsePromoInput({ code: 'BAD', discountType: 'fixed', discountValue: -1 }),
    /non-negative/,
  )
  assert.throws(
    () => parsePromoInput({ code: 'BAD', discountType: 'fixed', discountValue: 10, minOrder: -5 }),
    /non-negative/,
  )

  const db = await createTestDb()
  const code = await addPromo(db, {
    code: 'save10',
    discountType: 'percent',
    discountValue: '10',
    maxDiscount: '200',
    minOrder: '500',
  })
  assert.equal(code, 'SAVE10')
  let [promo] = await db.select().from(promoCodes).where(eq(promoCodes.code, code))
  assert.equal(promo.active, true)
  assert.equal(promo.maxDiscount, 200)

  assert.equal(await togglePromo(db, code), false)
  await expirePromo(db, code)
  ;[promo] = await db.select().from(promoCodes).where(eq(promoCodes.code, code))
  assert.equal(promo.active, false)
  assert.ok(promo.expiresAt instanceof Date)
})

const paidOrder = (db, values) =>
  db
    .insert(orders)
    .values({
      orderNumber: values.id,
      trackToken: `track-${values.id}`,
      pharmacyId: 'amin',
      area: 'gulshan',
      payment: 'cod',
      subtotal: values.subtotal,
      fee: 0,
      total: values.subtotal,
      paymentStatus: values.status,
      commissionAmount: values.commission,
      rerouted: values.rerouted ?? false,
      payoutSettled: false,
    })
    .returning({ id: orders.id })

test('analytics derives money and rejection metrics from orders and searches', async () => {
  const db = await createTestDb()
  await paidOrder(db, { id: 'A1', subtotal: 1000, status: 'paid', commission: 100 })
  await paidOrder(db, { id: 'A2', subtotal: 2000, status: 'delivered', commission: 200, rerouted: true })
  await paidOrder(db, { id: 'A3', subtotal: 500, status: 'pending_payment', commission: 0 })
  await db.insert(searchMisses).values([{ query: 'aspirin' }, { query: 'aspirin' }, { query: 'unknown-meds' }])

  const metrics = await getAdminAnalytics(db)
  assert.equal(metrics.gmv, 3000)
  assert.equal(metrics.commission, 300)
  assert.equal(metrics.aov, 1500)
  assert.equal(metrics.paidCount, 2)
  assert.equal(metrics.rejectionRate, 50)
  assert.deepEqual(metrics.topMisses[0], { query: 'aspirin', searches: 2 })
})

test('analytics exposes daily GMV and orders-by-status groupings', async () => {
  const db = await createTestDb()
  await paidOrder(db, { id: 'C1', subtotal: 1200, status: 'paid', commission: 120 })
  await paidOrder(db, { id: 'C2', subtotal: 800, status: 'delivered', commission: 80 })
  await paidOrder(db, { id: 'C3', subtotal: 500, status: 'cod_pending', commission: 0 })
  await db.update(orders).set({ status: 5 }).where(eq(orders.orderNumber, 'C2'))

  const metrics = await getAdminAnalytics(db)
  assert.ok(Array.isArray(metrics.dailyGmv))
  assert.equal(metrics.dailyGmv.length, 1)
  assert.match(metrics.dailyGmv[0].day, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(metrics.dailyGmv[0].gmv, 2000)

  const statuses = Object.fromEntries(metrics.statusCounts.map((row) => [row.status, row.count]))
  assert.equal(statuses[0], 2)
  assert.equal(statuses[5], 1)
})

test('payout helpers settle only eligible pharmacy orders and zero rider unpaid earnings', async () => {
  const db = await createTestDb()
  const [eligible] = await paidOrder(db, { id: 'P1', subtotal: 1000, status: 'paid', commission: 100 })
  const [pending] = await paidOrder(db, { id: 'P2', subtotal: 500, status: 'pending_payment', commission: 0 })
  await db
    .insert(riders)
    .values({ id: 'rider-pay', email: 'rider-pay@test', name: 'Rider', unpaidEarnings: 300, totalEarnings: 900 })

  const before = await getAdminPayouts(db)
  assert.equal(before.pharmacies.find((p) => p.id === 'amin').amount, 900)
  assert.equal(before.riders.find((r) => r.id === 'rider-pay').amount, 300)

  assert.equal(await settlePharmacyPayout(db, 'amin', 'admin@test'), 1)
  const after = await getAdminPayouts(db)
  assert.equal(after.pharmacies.find((p) => p.id === 'amin').amount, 0)
  const unsettled = await db.select().from(orders).where(eq(orders.id, pending.id))
  assert.equal(unsettled[0].payoutSettled, false)
  const settled = await db.select().from(orders).where(eq(orders.id, eligible.id))
  assert.equal(settled[0].payoutSettled, true)

  assert.equal(await settleRiderPayout(db, 'rider-pay', 'admin@test'), 1)
  const [rider] = await db.select().from(riders).where(eq(riders.id, 'rider-pay'))
  assert.equal(rider.unpaidEarnings, 0)
  assert.equal(rider.totalEarnings, 900)
})
