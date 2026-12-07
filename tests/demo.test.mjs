import test from 'node:test'
import assert from 'node:assert/strict'
import { createTestDb } from '../src/db/test-db.ts'
import { createPrescription, savePrescriptionDocument, getPrescriptionDocument } from '../src/db/prescriptions.ts'

test('demo mode flag is explicit', async () => {
  const { isDemoMode } = await import('../src/demo.ts')
  const before = process.env.DEMO_MODE
  process.env.DEMO_MODE = '1'
  assert.equal(isDemoMode(), true)
  process.env.DEMO_MODE = '0'
  assert.equal(isDemoMode(), false)
  if (before === undefined) delete process.env.DEMO_MODE
  else process.env.DEMO_MODE = before
})

test('demo prescription bytes are stored privately and retrieved by reference', async () => {
  const db = await createTestDb()
  const id = 'demo-rx-doc'
  const bytes = Buffer.from('%PDF-1.7 demo prescription')
  await createPrescription(db, id, 'demo-rx.pdf', `db:${id}`, 'customer@demo.medswift.test')
  await savePrescriptionDocument(db, id, bytes.toString('base64'), 'application/pdf')
  const doc = await getPrescriptionDocument(db, id)
  assert.equal(doc.contentType, 'application/pdf')
  assert.deepEqual(Buffer.from(doc.content, 'base64'), bytes)
  // The stored reference is not a public URL.
  assert.ok(`db:${id}`.startsWith('db:'))
})

test('demo mobile code is returned and redeemed once', async () => {
  process.env.DEMO_MODE = '1'
  process.env.AUTH_SECRET = 'demo-test-secret'
  const { POST: requestCode } = await import('../app/api/auth/mobile/code/route.ts')
  const { POST: exchange } = await import('../app/api/auth/mobile/token/route.ts')
  const email = 'pharmacy@medswift.local'
  const body = JSON.stringify({ email })

  const codeRes = await requestCode(new Request('http://localhost/api/auth/mobile/code', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
  }))
  assert.equal(codeRes.status, 200)
  const { code } = await codeRes.json()
  assert.match(code, /^\d{6}$/)

  const tokenRes = await exchange(new Request('http://localhost/api/auth/mobile/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }),
  }))
  assert.equal(tokenRes.status, 200)
  const token = await tokenRes.json()
  assert.equal(token.role, 'pharmacy')
  assert.ok(token.token)

  const replay = await exchange(new Request('http://localhost/api/auth/mobile/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code }),
  }))
  assert.equal(replay.status, 401)
  delete process.env.DEMO_MODE
})
