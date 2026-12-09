import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { createTestDb } from '../src/db/test-db.ts'
import { getPrescription, setPrescriptionReview } from '../src/db/prescriptions.ts'
import { createNotification } from '../src/db/notifications.ts'
import { notifications, prescriptions } from '../src/db/schema.ts'

async function pendingRx(db, customerEmail = 'rx-patient@example.com') {
  const id = `rx-${randomUUID()}`
  await db.insert(prescriptions).values({
    id,
    fileName: 'scan.pdf',
    url: `/api/prescriptions/${id}/file`,
    status: 'pending',
    customerEmail,
  })
  return id
}

test('setPrescriptionReview saves recommendedItems and keeps them on unrelated partial updates', async () => {
  const db = await createTestDb()
  const id = await pendingRx(db)
  const items = [
    { medicineId: 'panadol-500', qty: 2 },
    { medicineId: 'augmentin-625', qty: 1 },
  ]

  await setPrescriptionReview(db, id, { status: 'approved', recommendedItems: items })
  assert.deepEqual((await getPrescription(db, id)).recommendedItems, items)

  // undefined leaves the saved list untouched
  await setPrescriptionReview(db, id, { status: 'approved', notes: 'Follow up with patient' })
  assert.deepEqual((await getPrescription(db, id)).recommendedItems, items)
})

test('setPrescriptionReview stores [] as-is and clears recommendedItems with null', async () => {
  const db = await createTestDb()
  const id = await pendingRx(db)

  await setPrescriptionReview(db, id, { status: 'approved', recommendedItems: [{ medicineId: 'panadol-500', qty: 1 }] })
  await setPrescriptionReview(db, id, { status: 'approved', recommendedItems: [] })
  assert.deepEqual((await getPrescription(db, id)).recommendedItems, [])

  await setPrescriptionReview(db, id, { status: 'approved', recommendedItems: null })
  assert.equal((await getPrescription(db, id)).recommendedItems, null)
})

test('createNotification records an in-app row for the customer', async () => {
  const db = await createTestDb()
  const id = `rx-${randomUUID()}`
  const email = `notify-${randomUUID()}@example.com`

  await createNotification(db, {
    recipientEmail: email,
    title: 'Prescription approved',
    body: `Prescription ${id} was approved. Recommended medicines may be available in your account.`,
    entityId: id,
  })

  const rows = await db.select().from(notifications).where(eq(notifications.recipientEmail, email))
  assert.equal(rows.length, 1)
  assert.equal(rows[0].title, 'Prescription approved')
  assert.equal(rows[0].entityId, id)
  assert.equal(rows[0].read, false)
})
