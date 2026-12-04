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
import { isStaffRole, requireApiRole } from '../../../src/auth-guards'

const PRIMARY_ADMIN_EMAIL = 'admin@medswift.local'
const normalizeEmail = (email: unknown) => String(email ?? '').trim().toLowerCase()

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
  if (body.type === 'assignPrescription') {
    const { assignPrescription } = await import('../../../src/db/prescriptions')
    await assignPrescription(db, String(body.id), String(body.pharmacyId))
  }
  if (body.type === 'approve') await approveVerification(db, String(body.id))
  if (body.type === 'changes') await requestChanges(db, String(body.id))
  if (body.type === 'resolve') await resolveFlag(db, String(body.id))
  if (body.type === 'addStaff') {
    if (!isStaffRole(body.role)) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    const email = normalizeEmail(body.email)
    if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 })
    // Protect the primary admin: it can only ever hold the admin role.
    if (email === PRIMARY_ADMIN_EMAIL && body.role !== 'admin') {
      return NextResponse.json({ error: 'Cannot change primary admin role' }, { status: 400 })
    }
    await addStaff(db, email, body.role, body.pharmacyId, body.riderId)
  }
  if (body.type === 'setRole') {
    if (!isStaffRole(body.role)) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
    const email = normalizeEmail(body.email)
    if (!email) return NextResponse.json({ error: 'Email required' }, { status: 400 })
    if (email === PRIMARY_ADMIN_EMAIL && body.role !== 'admin') {
      return NextResponse.json({ error: 'Cannot change primary admin role' }, { status: 400 })
    }
    await setStaffRole(db, email, body.role)
  }
  if (body.type === 'removeStaff') {
    const email = normalizeEmail(body.email)
    if (email === PRIMARY_ADMIN_EMAIL) return NextResponse.json({ error: 'Cannot remove primary admin' }, { status: 400 })
    await removeStaff(db, email)
  }
  return NextResponse.json({ ok: true })
}
