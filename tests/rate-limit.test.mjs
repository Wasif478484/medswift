import test from 'node:test'
import assert from 'node:assert/strict'
import { checkRateLimit, rateLimitResponse, clientIp } from '../src/rate-limit.ts'

const requestWithIp = (ip) =>
  new Request('http://localhost/api/orders', {
    headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` },
  })

test('clientIp uses the first forwarded address', () => {
  assert.equal(clientIp(requestWithIp('203.0.113.9')), '203.0.113.9')
  assert.equal(clientIp(new Request('http://localhost/api/orders')), 'local')
})

test('rate limit allows up to the limit then blocks until the window resets', () => {
  const store = new Map()
  const options = { key: 'orders-window-test', limit: 2, windowMs: 60_000 }
  const request = requestWithIp('203.0.113.10')

  assert.equal(checkRateLimit(request, options, 1_000, store).ok, true)
  assert.equal(checkRateLimit(request, options, 1_100, store).ok, true)
  assert.equal(checkRateLimit(request, options, 1_200, store).ok, false)
  assert.equal(checkRateLimit(request, options, 61_100, store).ok, true)
})

test('rate limit response is JSON 429 with Retry-After', () => {
  const options = { key: 'prescriptions-429-test', limit: 1, windowMs: 60_000 }
  const request = requestWithIp('203.0.113.11')

  assert.equal(rateLimitResponse(request, options), null)
  const response = rateLimitResponse(request, options)
  assert.equal(response?.status, 429)
  assert.equal(response?.headers.get('Retry-After'), '60')
  assert.match(response?.headers.get('Content-Type') ?? '', /application\/json/)
})
