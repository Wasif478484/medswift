import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from '../src/db/test-db.ts'
import { isStaffAllowed } from '../src/db/staff.ts'

test('seeded allowlist accepts and rejects emails', async () => {
  const db = await createTestDb()
  assert.equal(await isStaffAllowed(db, 'admin@medswift.local'), true)
  assert.equal(await isStaffAllowed(db, 'nobody@example.com'), false)
  assert.equal(await isStaffAllowed(db, null), false)
})
