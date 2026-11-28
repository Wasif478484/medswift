import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { registerPushToken } from '../../../../src/db/staff'
import { claimsFromRequest } from '../../../../src/auth-mobile'

export async function POST(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const token = String(body.token ?? '')
  const platform = String(body.platform ?? 'ios')
  if (!token) return NextResponse.json({ error: 'Token required' }, { status: 400 })

  await registerPushToken(await getDb(), claims.email, token, platform)
  return NextResponse.json({ ok: true })
}
