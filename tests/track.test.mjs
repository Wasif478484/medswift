import test from 'node:test'
import assert from 'node:assert/strict'
import { canSeeOtp, etaForOrder, mapPoints, polylinePath } from '../src/track.ts'

const order = { orderToken: 'secret-token', orderEmail: 'owner@example.com' }

test('OTP is visible to the owner or a correct token, never staff-only', () => {
  assert.equal(canSeeOtp({ ...order, token: 'secret-token', callerEmail: null }), true)
  assert.equal(canSeeOtp({ ...order, token: null, callerEmail: 'owner@example.com' }), true)
  // Staff access without token or owner email must not reveal it.
  assert.equal(canSeeOtp({ ...order, token: null, callerEmail: 'pharmacy@example.com' }), false)
  assert.equal(canSeeOtp({ ...order, token: 'wrong', callerEmail: 'rider@example.com' }), false)
  assert.equal(canSeeOtp({ ...order, token: '', callerEmail: '' }), false)
  assert.equal(canSeeOtp({ orderToken: 'secret-token' }), false)
})

test('ETA needs a real rider and customer position', () => {
  assert.equal(etaForOrder({ rider: null, customer: { lat: 24.86, lng: 67.0 } }), null)
  assert.equal(etaForOrder({ rider: { lat: 24.9, lng: 67.1 }, customer: null }), null)
  assert.equal(etaForOrder({ rider: { lat: NaN, lng: 67.1 }, customer: { lat: 24.86, lng: 67 } }), null)
  const eta = etaForOrder({
    rider: { lat: 24.9, lng: 67.1 },
    customer: { lat: 24.8, lng: 67.0 },
  })
  assert.ok(typeof eta === 'number' && eta > 0)
})

test('map points exclude a missing rider', () => {
  const points = mapPoints({
    pharmacyLocation: { lat: 24.92, lng: 67.09 },
    customerLocation: { lat: 24.8, lng: 67.03 },
    riderLocation: null,
  })
  assert.deepEqual(points.pharmacy, { lat: 24.92, lng: 67.09 })
  assert.deepEqual(points.customer, { lat: 24.8, lng: 67.03 })
  assert.equal(points.rider, null)
  assert.equal(polylinePath(points).length, 2)
  assert.deepEqual(mapPoints({}), { pharmacy: null, customer: null, rider: null })
})

test('polyline follows pharmacy to rider to customer as a straight-line fallback', () => {
  assert.deepEqual(
    polylinePath({
      pharmacy: { lat: 1, lng: 1 },
      customer: { lat: 3, lng: 3 },
      rider: { lat: 2, lng: 2 },
    }),
    [
      { lat: 1, lng: 1 },
      { lat: 2, lng: 2 },
      { lat: 3, lng: 3 },
    ],
  )
  assert.deepEqual(polylinePath({ pharmacy: null, customer: null, rider: null }), [])
})
