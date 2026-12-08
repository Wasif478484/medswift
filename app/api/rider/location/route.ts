import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { updateRiderLocation } from '../../../../src/db/riders'
import { requireApiRole } from '../../../../src/auth-guards'
import { isValidCoords } from '../../../../src/pricing'

export async function POST(request: Request) {
  // Location writes are rider-only and tied to the caller's live rider identity.
  const identity = await requireApiRole(request, 'rider')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!identity.riderId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => null)
  if (!isValidCoords(body)) return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 })

  await updateRiderLocation(await getDb(), identity.riderId, body.lat, body.lng)
  return NextResponse.json({ ok: true })
}
