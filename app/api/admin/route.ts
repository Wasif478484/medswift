import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import { listAllVerifications, listFlags } from '../../../src/db/admin'
import { approveVerification, requestChanges, resolveFlag } from '../../../src/db/admin'
import { claimsFromRequest } from '../../../src/auth-mobile'

export async function GET(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims || claims.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  const [verifications, flags] = await Promise.all([listAllVerifications(db), listFlags(db, false)])
  return NextResponse.json({ verifications, flags })
}

export async function POST(request: Request) {
  const claims = await claimsFromRequest(request)
  if (!claims || claims.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json()
  const db = await getDb()
  if (body.type === 'approve') await approveVerification(db, String(body.id))
  if (body.type === 'changes') await requestChanges(db, String(body.id))
  if (body.type === 'resolve') await resolveFlag(db, String(body.id))
  return NextResponse.json({ ok: true })
}
