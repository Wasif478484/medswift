import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { registerPushToken } from '../../../../src/db/staff'
import { requireApiRole } from '../../../../src/auth-guards'

export async function POST(request: Request) {
  // Push registration requires an authenticated staff caller (cookie session or Bearer token).
  const identity = await requireApiRole(request, 'pharmacy', 'rider', 'admin')
  if (!identity || !identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const token = String(body.token ?? '')
  const platform = String(body.platform ?? 'ios')
  if (!token) return NextResponse.json({ error: 'Token required' }, { status: 400 })

  await registerPushToken(await getDb(), identity.email, token, platform)
  return NextResponse.json({ ok: true })
}
