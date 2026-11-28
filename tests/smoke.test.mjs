import test from 'node:test'
import assert from 'node:assert/strict'

const base = process.env.BASE_URL ?? 'http://localhost:3000'

async function reachable() {
  try {
    await fetch(base)
    return true
  } catch {
    return false
  }
}

test('smoke: public routes respond', async (t) => {
  if (!(await reachable())) {
    t.skip('dev server not running')
    return
  }
  for (const path of ['/', '/how', '/partners', '/rx', '/browse', '/sign-in', '/track', '/cart', '/checkout', '/account']) {
    const res = await fetch(`${base}${path}`)
    assert.equal(res.status, 200, path)
  }
})
