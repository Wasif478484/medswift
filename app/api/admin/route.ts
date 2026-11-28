import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import {
  addStaff,
  approveVerification,
  listAllVerifications,
  listFlags,
  listStaff,
  removeStaff,
  requestChanges,
  resolveFlag,
  setStaffRole,
} from '../../../src/db/admin'
import { getAdminMetrics } from '../../../src/db/metrics'
import { requireApiRole } from '../../../src/auth-guards'

export async function GET(request: Request) {
  if (!await requireApiRole(request, 'admin')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  const [verifications, flags, staff, metrics] = await Promise.all([
    listAllVerifications(db),
    listFlags(db, false),
    listStaff(db),
    getAdminMetrics(db),
  ])
  return NextResponse.json({ verifications, flags, staff, metrics })
}

export async function POST(request: Request) {
  if (!await requireApiRole(request, 'admin')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json()
  const db = await getDb()
  if (body.type === 'approve') await approveVerification(db, String(body.id))
  if (body.type === 'changes') await requestChanges(db, String(body.id))
  if (body.type === 'resolve') await resolveFlag(db, String(body.id))
  if (body.type === 'addStaff') await addStaff(db, String(body.email), String(body.role), body.pharmacyId, body.riderId)
  if (body.type === 'setRole') await setStaffRole(db, String(body.email), String(body.role))
  if (body.type === 'removeStaff') {
    if (body.email === 'admin@medswift.local') return NextResponse.json({ error: 'Cannot remove primary admin' }, { status: 400 })
    await removeStaff(db, String(body.email))
  }
  return NextResponse.json({ ok: true })
}
