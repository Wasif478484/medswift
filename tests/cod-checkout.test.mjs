import test from 'node:test'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { POST } from '../app/api/orders/route.ts'
import { getDb } from '../src/db/client.ts'
import { orders } from '../src/db/schema.ts'

const COOKIE = 'medswift_guest=0123456789abcdef0123456789abcdef'

function request(body, key = 'cod-checkout-test') {
  return new Request('http://localhost/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, Cookie: COOKIE },
    body: JSON.stringify(body),
  })
}

const base = {
  pharmacyId: 'amin',
  area: 'gulshan',
  payment: 'cod',
  deliveryAddress: { addressLine: 'Block 6, Gulshan-e-Iqbal', area: 'gulshan', recipientName: 'Test', phone: '03000000000' },
  lines: [{ medicineId: 'panadol-500', qty: 1 }],
}

test('COD checkout is accepted and starts pharmacy-matched', async () => {
  const res = await POST(request(base, 'cod-accepted'))
  assert.equal(res.status, 200)
  const order = await res.json()
  assert.equal(order.status, 1)
  assert.ok(order.trackToken)
  const [row] = await (await getDb()).select().from(orders).where(eq(orders.id, order.id))
  assert.equal(row.paymentStatus, 'cod_pending')
  assert.equal(row.payment, 'cod')
  assert.equal(row.deliveryAddress?.recipientName, 'Test')
  assert.equal(row.deliveryAddress?.phone, '03000000000')
  assert.equal(row.deliveryAddress?.streetAddress, 'Block 6, Gulshan-e-Iqbal')
})

test('recipient name and phone are required', async () => {
  for (const field of ['recipientName', 'phone']) {
    const res = await POST(
      request({ ...base, deliveryAddress: { ...base.deliveryAddress, [field]: '' } }, `cod-missing-${field}`),
    )
    assert.equal(res.status, 400, field)
  }
})

test('card and wallet are rejected', async () => {
  for (const payment of ['card', 'wallet', 'online']) {
    const res = await POST(request({ ...base, payment }, `cod-reject-${payment}`))
    assert.equal(res.status, 400, payment)
  }
})

test('a delivery address is required', async () => {
  const { deliveryAddress, ...withoutAddress } = base
  const res = await POST(request(withoutAddress, 'cod-no-address'))
  assert.equal(res.status, 400)
})

test('same key and body replays the same COD order', async () => {
  const first = await (await POST(request(base, 'cod-replay'))).json()
  const second = await (await POST(request(base, 'cod-replay'))).json()
  assert.equal(second.id, first.id)
  assert.equal(second.orderNumber, first.orderNumber)
})
