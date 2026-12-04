import test from 'node:test'
import assert from 'node:assert/strict'
import { sniffFileType, safeStorageName } from '../src/db/security.ts'
import { canReadOrder, canPharmacyActOnOrder } from '../src/db/order-access.ts'
import { createTestDb } from '../src/db/test-db.ts'
import { createPrescription, setPrescriptionReview, getPrescription } from '../src/db/prescriptions.ts'

test('sniffs real file types and rejects spoofed content', () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
  const pdf = new TextEncoder().encode('%PDF-1.7 hello')
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 1, 1, 1, 0x57, 0x45, 0x42, 0x50])
  const html = new TextEncoder().encode('<html><script>alert(1)</script>')
  assert.equal(sniffFileType(jpeg), 'image/jpeg')
  assert.equal(sniffFileType(png), 'image/png')
  assert.equal(sniffFileType(pdf), 'application/pdf')
  assert.equal(sniffFileType(webp), 'image/webp')
  assert.equal(sniffFileType(html), null)
  assert.equal(safeStorageName('a/b/../x', 'image/png'), 'abx.png')
})

test('order reads require token, ownership or staff; pharmacy scope enforced', () => {
  const order = { id: 1, pharmacyId: 'amin', customerEmail: 'a@x', trackToken: 'tok', status: 0, riderId: null }
  assert.equal(canReadOrder(order, { email: null, role: null }, 'tok'), true)
  assert.equal(canReadOrder(order, { email: null, role: null }, 'wrong'), false)
  assert.equal(canReadOrder(order, { email: 'a@x', role: 'customer' }, null), true)
  assert.equal(canReadOrder(order, { email: 'b@x', role: 'customer' }, null), false)
  assert.equal(canReadOrder(order, { email: null, role: null }, null), false)
  assert.equal(canReadOrder(order, { email: null, role: 'pharmacy', pharmacyId: 'amin' }, null), true)
  assert.equal(canReadOrder(order, { email: null, role: 'pharmacy', pharmacyId: 'other' }, null), false)
  // Unassigned ready jobs are the shared rider job pool; assigned jobs are private to their rider.
  assert.equal(canReadOrder(order, { email: null, role: 'rider', riderId: 'r1' }, null), true)
  assert.equal(canReadOrder(order, { email: null, role: 'rider', riderId: null }, null), true)
  assert.equal(canReadOrder({ ...order, riderId: 'r1' }, { email: null, role: 'rider', riderId: 'r2' }, null), false)
  assert.equal(canReadOrder({ ...order, riderId: 'r1' }, { email: null, role: 'rider', riderId: 'r1' }, null), true)
  assert.equal(canPharmacyActOnOrder(order, { email: null, role: 'pharmacy', pharmacyId: 'other' }), false)
  assert.equal(canPharmacyActOnOrder(order, { email: null, role: 'pharmacy', pharmacyId: 'amin' }), true)
  assert.equal(canPharmacyActOnOrder(order, { email: null, role: 'customer' }), false)
})

test('prescription review records reviewer and clears rejection on approval', async () => {
  const db = await createTestDb()
  await createPrescription(db, 'rx1', 'rx1.pdf', 'local:rx1.pdf', 'cust@x')
  await setPrescriptionReview(db, 'rx1', { status: 'rejected', reviewedBy: 'ph@x', rejectionReason: 'unreadable' })
  let p = await getPrescription(db, 'rx1')
  assert.equal(p.status, 'rejected')
  assert.equal(p.reviewedBy, 'ph@x')
  assert.equal(p.rejectionReason, 'unreadable')
  await setPrescriptionReview(db, 'rx1', { status: 'approved', reviewedBy: 'ph@x', rejectionReason: null })
  p = await getPrescription(db, 'rx1')
  assert.equal(p.status, 'approved')
  assert.equal(p.rejectionReason, null)
})
