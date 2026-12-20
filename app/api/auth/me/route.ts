import { NextResponse } from 'next/server'
import { claimsFromRequest } from '../../../../src/auth-mobile'
import { rateLimitResponse } from '../../../../src/rate-limit'

export async function GET(request: Request) {
  const limited = rateLimitResponse(request, { key: 'auth-me', limit: 60, windowMs: 60_000 })
  if (limited) return limited
  const claims = await claimsFromRequest(request)
  if (!claims) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(claims)
}
