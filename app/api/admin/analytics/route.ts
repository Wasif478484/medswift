import { NextResponse } from 'next/server'
import { getDb } from '../../../../src/db/client'
import { getAdminAnalytics } from '../../../../src/db/analytics'
import { requireApiRole } from '../../../../src/auth-guards'

export async function GET(request: Request) {
  if (!await requireApiRole(request, 'admin')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  return NextResponse.json(await getAdminAnalytics(db))
}
