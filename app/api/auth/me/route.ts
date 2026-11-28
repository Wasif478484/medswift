import { NextResponse } from 'next/server'
import { claimsFromRequest } from '../../../../src/auth-mobile'

export async function GET(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json(claims)
}
