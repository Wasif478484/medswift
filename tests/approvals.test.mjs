import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { approvePharmacyVerification, approveRiderApplication, rejectRiderApplication } from '../src/db/admin.ts'
import { pharmacies, riderApplications, riders, staff, verifications } from '../src/db/schema.ts'

const ACTOR = 'admin@medswift.local'

async function addVerification(db, overrides = {}) {
  const id = `test-verification-${randomUUID()}`
  await db.insert(verifications).values({
    id,
    pharmacy: 'Test Approval Pharmacy',
    owner: 'Test Owner',
    area: 'gulshan',
    licence: 'TEST-LIC-001',
    submitted: new Date().toISOString(),
    notes: '',
    status: 'pending',
    applicantEmail: `test-pharmacy-${randomUUID()}@example.test`,
    documentUrl: null,
    address: 'Test Street 1',
    phone: '0300-0000000',
    ...overrides,
  })
  return id
}

async function addRiderApplication(db, overrides = {}) {
  const id = `test-rider-application-${randomUUID()}`
  await db.insert(riderApplications).values({
    id,
    applicantEmail: `test-rider-${randomUUID()}@example.test`,
    name: 'Test Rider',
    phone: '0301-0000000',
    vehicleType: 'Motorcycle',
    vehicleNumber: 'TEST-123',
    cnicNumber: '42101-1234567-1',
    status: 'pending',
    ...overrides,
  })
  return id
}

test('pharmacy approval creates a verified pharmacy, staff access and keeps the verification', async () => {
  const db = await createTestDb()
  const email = `approve-pharmacy-${randomUUID()}@example.test`
  const id = await addVerification(db, { applicantEmail: email })

  await approvePharmacyVerification(db, id, ACTOR)

  const verification = await db.select().from(verifications).where(eq(verifications.id, id)).then((r) => r[0])
  assert.equal(verification.status, 'approved')

  const created = await db.select().from(pharmacies).where(eq(pharmacies.name, 'Test Approval Pharmacy'))
  assert.equal(created.length, 1)
  assert.equal(created[0].verified, true)
  assert.equal(created[0].area, 'gulshan')
  assert.equal(created[0].rating, 0)
  assert.equal(created[0].distances.gulshan, 0)
  assert.ok(created[0].distances.dha > 0)

  const staffRow = await db.select().from(staff).where(eq(staff.email, email)).then((r) => r[0])
  assert.equal(staffRow.role, 'pharmacy')
  assert.equal(staffRow.pharmacyId, created[0].id)
})

test('rider approval creates a rider, staff access and approves the application', async () => {
  const db = await createTestDb()
  const email = `approve-rider-${randomUUID()}@example.test`
  const id = await addRiderApplication(db, { applicantEmail: email })

  await approveRiderApplication(db, id, ACTOR)

  const application = await db
    .select()
    .from(riderApplications)
    .where(eq(riderApplications.id, id))
    .then((r) => r[0])
  assert.equal(application.status, 'approved')
  assert.equal(application.reviewedBy, ACTOR)
  assert.ok(application.reviewedAt)

  const rider = await db.select().from(riders).where(eq(riders.email, email)).then((r) => r[0])
  assert.equal(rider.online, false)
  assert.equal(rider.unpaidEarnings, 0)
  assert.equal(rider.totalEarnings, 0)

  const staffRow = await db.select().from(staff).where(eq(staff.email, email)).then((r) => r[0])
  assert.equal(staffRow.role, 'rider')
  assert.equal(staffRow.riderId, rider.id)
})

test('approving the same pharmacy verification twice does not duplicate', async () => {
  const db = await createTestDb()
  const email = `double-approve-${randomUUID()}@example.test`
  const id = await addVerification(db, { applicantEmail: email })

  await approvePharmacyVerification(db, id, ACTOR)
  await assert.rejects(() => approvePharmacyVerification(db, id, ACTOR), /not awaiting approval/)

  const created = await db.select().from(pharmacies).where(eq(pharmacies.name, 'Test Approval Pharmacy'))
  assert.equal(created.length, 1)
  const staffRows = await db.select().from(staff).where(eq(staff.email, email))
  assert.equal(staffRows.length, 1)
  const verification = await db.select().from(verifications).where(eq(verifications.id, id)).then((r) => r[0])
  assert.equal(verification.status, 'approved')
})

test('rejecting a rider application records the decision without creating a rider', async () => {
  const db = await createTestDb()
  const email = `reject-rider-${randomUUID()}@example.test`
  const id = await addRiderApplication(db, { applicantEmail: email })

  await rejectRiderApplication(db, id, ACTOR, 'Documents incomplete')

  const application = await db
    .select()
    .from(riderApplications)
    .where(eq(riderApplications.id, id))
    .then((r) => r[0])
  assert.equal(application.status, 'rejected')
  assert.equal(application.notes, 'Documents incomplete')
  assert.equal(application.reviewedBy, ACTOR)
  const rider = await db.select().from(riders).where(eq(riders.email, email))
  assert.equal(rider.length, 0)
  const staffRow = await db.select().from(staff).where(eq(staff.email, email))
  assert.equal(staffRow.length, 0)
})

test('unknown ids are rejected cleanly', async () => {
  const db = await createTestDb()
  await assert.rejects(() => approvePharmacyVerification(db, 'missing-verification', ACTOR), /not found/i)
  await assert.rejects(() => approveRiderApplication(db, 'missing-rider-application', ACTOR), /not found/i)
})
