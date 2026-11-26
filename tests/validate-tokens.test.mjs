import test from 'node:test'
import assert from 'node:assert/strict'
import { findHardcodedColors, validateTemp } from '../scripts/validate-tokens.mjs'

test('flags a hardcoded colour in a component stylesheet', () => {
  assert.deepEqual(findHardcodedColors('.card { background: #fff; }'), ['#fff'])
})

test('accepts a semantic token reference', () => {
  assert.deepEqual(findHardcodedColors('.card { background: var(--surface); }'), [])
})

test('flags rgb and named colours but allows translucent overlays', () => {
  assert.equal(findHardcodedColors('color: rgb(1, 2, 3)').length, 1)
  assert.equal(findHardcodedColors('color: white').length, 1)
  assert.equal(findHardcodedColors('background: rgba(255, 255, 255, 0.08)').length, 0)
})

test('scans tsx files outside the token directory', () => {
  assert.equal(validateTemp(), true)
})
