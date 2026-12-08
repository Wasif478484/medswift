import test from 'node:test'
import assert from 'node:assert/strict'
import {
  deliveryFeeFor,
  estimateEtaMin,
  haversineKm,
  isValidCoords,
  riderPayoutFor,
} from '../src/pricing.ts'

test('haversine is symmetric and zero for the same point', () => {
  const a = { lat: 24.92, lng: 67.09 }
  const b = { lat: 24.8, lng: 67.03 }
  assert.equal(haversineKm(a, a), 0)
  assert.equal(haversineKm(a, b), haversineKm(b, a))
  assert.ok(haversineKm(a, b) > 10 && haversineKm(a, b) < 20)
})

test('coordinates are validated', () => {
  assert.equal(isValidCoords({ lat: 24.9, lng: 67.1 }), true)
  assert.equal(isValidCoords({ lat: 100, lng: 67.1 }), false)
  assert.equal(isValidCoords({ lat: NaN, lng: 67.1 }), false)
  assert.equal(isValidCoords(null), false)
  assert.equal(isValidCoords({ lat: '24.9', lng: 67.1 }), false)
})

test('delivery fee is distance-based with a free threshold', () => {
  assert.equal(deliveryFeeFor(null, 500), 49) // no real distance: keep the flat fee
  assert.equal(deliveryFeeFor(2, 500), 50)
  assert.equal(deliveryFeeFor(3, 500), 50)
  assert.equal(deliveryFeeFor(4.2, 500), 80)
  assert.equal(deliveryFeeFor(8, 500), 125)
  assert.equal(deliveryFeeFor(8, 1500), 0)
  assert.equal(deliveryFeeFor(8, 2000), 0)
  assert.equal(deliveryFeeFor(null, 1500), 0)
})

test('rider payout is never invented without a distance', () => {
  assert.equal(riderPayoutFor(null), 0)
  assert.equal(riderPayoutFor(0), 80)
  assert.equal(riderPayoutFor(5.4), 161)
})

test('ETA estimate grows with distance', () => {
  assert.equal(estimateEtaMin(0), 12)
  assert.ok(estimateEtaMin(5) > estimateEtaMin(1))
  assert.ok(estimateEtaMin(0.1) >= 10)
})
