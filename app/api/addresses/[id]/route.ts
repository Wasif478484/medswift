import { NextResponse } from 'next/server'
import { requireApiRole } from '../../../../src/auth-guards'
import { deleteAddress, parseAddressInput, updateAddress } from '../../../../src/db/addresses'
import { getDb } from '../../../../src/db/client'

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

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await customerEmail(request)
  if ('error' in caller) return caller.error
  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 })
  }
  const parsed = parseAddressInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const address = await updateAddress(await getDb(), caller.email, id, parsed.value)
  if (!address) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(address)
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await customerEmail(request)
  if ('error' in caller) return caller.error
  const { id } = await params

  const address = await deleteAddress(await getDb(), caller.email, id)
  if (!address) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
