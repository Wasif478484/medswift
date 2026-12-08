import { NextResponse } from 'next/server'
import { requireApiRole } from '../../../src/auth-guards'
import { createAddress, listAddresses, parseAddressInput } from '../../../src/db/addresses'
import { getDb } from '../../../src/db/client'

// requireApiRole can't tell "no session" from "wrong role", so ask it for every role
// and split the answer here: unauthenticated is 401, signed-in non-customers are 403.
async function customerEmail(request: Request) {
  const identity = await requireApiRole(request, 'customer', 'pharmacy', 'rider', 'admin')
  if (!identity) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  if (identity.role !== 'customer' || !identity.email) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { email: identity.email }
}

export async function GET(request: Request) {
  const caller = await customerEmail(request)
  if ('error' in caller) return caller.error
  const addresses = await listAddresses(await getDb(), caller.email)
  return NextResponse.json({ addresses })
}

export async function POST(request: Request) {
  const caller = await customerEmail(request)
  if ('error' in caller) return caller.error

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 })
  }
  const parsed = parseAddressInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  try {
    const address = await createAddress(await getDb(), caller.email, parsed.value)
    return NextResponse.json(address, { status: 201 })
  } catch (err) {
    const limit = err instanceof Error && err.message === 'Address limit reached'
    return NextResponse.json(
      { error: limit ? 'You can save at most 20 addresses' : 'Could not save address' },
      { status: 400 },
    )
  }
}
