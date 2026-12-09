import { NextResponse } from 'next/server'
import { getDb } from '../../../src/db/client'
import {
  addMedicine,
  addPromo,
  addStaff,
  approvePharmacyVerification,
  approveRiderApplication,
  dispatchRider,
  expirePromo,
  listAllVerifications,
  listFlags,
  listStaff,
  rejectRiderApplication,
  removeStaff,
  requestChanges,
  resolveFlag,
  setStaffRole,
  togglePromo,
  updateMedicine,
} from '../../../src/db/admin'
import { getAdminMetrics } from '../../../src/db/metrics'
import { approveQualityClaim } from '../../../src/db/quality'
import { isStaffRole, requireApiRole } from '../../../src/auth-guards'
import { logAudit } from '../../../src/db/audit'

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
  const identity = await requireApiRole(request, 'admin')
  if (!identity) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 })
  const db = await getDb()
  if (body.type === 'assignPrescription') {
    const id = String(body.id ?? '').trim()
    const pharmacyId = String(body.pharmacyId ?? '').trim()
    if (!id || !pharmacyId) return NextResponse.json({ error: 'Prescription and pharmacy required' }, { status: 400 })
    const { assignPrescription } = await import('../../../src/db/prescriptions')
    await assignPrescription(db, id, pharmacyId)
    await logAudit(db, {
      actorEmail: identity.email,
      actorRole: 'admin',
      action: 'assignPrescription',
      entityType: 'prescription',
      entityId: id,
      metadata: { pharmacyId },
    })
  }
  if (body.type === 'approve') {
    const id = String(body.id ?? '').trim()
    if (!id) return NextResponse.json({ error: 'Verification id required' }, { status: 400 })
    if (!identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    await approvePharmacyVerification(db, id, identity.email)
  }
  if (body.type === 'approveRider') {
    const id = String(body.id ?? '').trim()
    if (!id) return NextResponse.json({ error: 'Application id required' }, { status: 400 })
    if (!identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    await approveRiderApplication(db, id, identity.email)
  }
  if (body.type === 'rejectRider') {
    const id = String(body.id ?? '').trim()
    if (!id) return NextResponse.json({ error: 'Application id required' }, { status: 400 })
    if (!identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : undefined
    await rejectRiderApplication(db, id, identity.email, reason)
  }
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
  if (body.type === 'approveQualityClaim') {
    const reportId = Number(body.reportId)
    if (!Number.isInteger(reportId) || reportId <= 0) return NextResponse.json({ error: 'Report id required' }, { status: 400 })
    if (!identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    await approveQualityClaim(db, reportId, identity.email)
  }
  if (body.type === 'addMedicine') {
    const id = await addMedicine(db, body)
    await logAudit(db, { actorEmail: identity.email, actorRole: 'admin', action: 'addMedicine', entityType: 'medicine', entityId: id })
  }
  if (body.type === 'updateMedicine') {
    const id = String(body.id ?? '').trim()
    if (!id) return NextResponse.json({ error: 'Medicine id required' }, { status: 400 })
    await updateMedicine(db, id, body)
    await logAudit(db, { actorEmail: identity.email, actorRole: 'admin', action: 'updateMedicine', entityType: 'medicine', entityId: id })
  }
  if (body.type === 'addPromo') {
    const code = await addPromo(db, body)
    await logAudit(db, { actorEmail: identity.email, actorRole: 'admin', action: 'addPromo', entityType: 'promo', entityId: code })
  }
  if (body.type === 'togglePromo' || body.type === 'expirePromo') {
    const code = String(body.code ?? '').trim()
    if (!code) return NextResponse.json({ error: 'Promo code required' }, { status: 400 })
    const action = body.type === 'togglePromo' ? 'togglePromo' : 'expirePromo'
    if (body.type === 'togglePromo') await togglePromo(db, code)
    else await expirePromo(db, code)
    await logAudit(db, { actorEmail: identity.email, actorRole: 'admin', action, entityType: 'promo', entityId: code })
  }
  if (body.type === 'dispatchRider') {
    const orderId = Number(body.orderId)
    const riderId = String(body.riderId ?? '').trim()
    if (!Number.isInteger(orderId) || orderId <= 0 || !riderId) {
      return NextResponse.json({ error: 'Order and rider required' }, { status: 400 })
    }
    if (!identity.email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    await dispatchRider(db, orderId, riderId, identity.email, typeof body.note === 'string' ? body.note : undefined)
  }
  return NextResponse.json({ ok: true })
}
