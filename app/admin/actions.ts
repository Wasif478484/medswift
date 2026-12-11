'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import {
  addMedicine,
  addPromo,
  addStaff,
  approvePharmacyVerification,
  approveRiderApplication,
  assignPrescriptionToPharmacy,
  dispatchRider,
  expirePromo,
  logAdminAction,
  rejectRiderApplication,
  removeStaff,
  requestChanges,
  resolveFlag,
  setStaffRole,
  togglePromo,
  updateMedicine,
} from '../../src/db/admin'
import {
  settlePharmacyPayout,
  settleRiderPayout,
} from '../../src/db/analytics'
import { approveQualityClaim } from '../../src/db/quality'
import { settleRiderCash } from '../../src/db/riders'
import { assertRole, isStaffRole } from '../../src/auth-guards'

const PRIMARY_ADMIN_EMAIL = 'admin@medswift.local'
const normalizeEmail = (email: string) => email.trim().toLowerCase()

async function audit(action: string, entityType: string, entityId: string, metadata?: Record<string, unknown>) {
  const { session, role } = await assertRole('admin')
  const db = await getDb()
  await logAdminAction(db, {
    actorEmail: session.user.email ?? null,
    actorRole: role,
    action,
    entityType,
    entityId,
    metadata,
  })
  return db
}

export async function approve(id: string) {
  const { session } = await assertRole('admin')
  if (!session.user.email) throw new Error('Admin email required')
  const db = await getDb()
  await approvePharmacyVerification(db, id, session.user.email)
  revalidatePath('/admin')
}

export async function approveRiderAction(id: string) {
  const { session } = await assertRole('admin')
  if (!session.user.email) throw new Error('Admin email required')
  const db = await getDb()
  await approveRiderApplication(db, id, session.user.email)
  revalidatePath('/admin')
}

export async function rejectRiderAction(id: string, reason?: string) {
  const { session } = await assertRole('admin')
  if (!session.user.email) throw new Error('Admin email required')
  const db = await getDb()
  await rejectRiderApplication(db, id, session.user.email, reason)
  revalidatePath('/admin')
}

export async function requestChangesAction(id: string) {
  const db = await audit('requestChanges', 'verification', id, { status: 'changesRequested' })
  await requestChanges(db, id)
  revalidatePath('/admin')
}

export async function resolveFlagAction(id: string) {
  const db = await audit('resolveFlag', 'flag', id, { resolved: true })
  await resolveFlag(db, id)
  revalidatePath('/admin')
}

export async function assignPrescriptionAction(id: string, pharmacyId: string) {
  const { session, role } = await assertRole('admin')
  const normalizedId = String(id ?? '').trim()
  const normalizedPharmacyId = String(pharmacyId ?? '').trim()
  if (!normalizedId || !normalizedPharmacyId) throw new Error('Prescription and pharmacy required')
  const db = await getDb()
  await logAdminAction(db, {
    actorEmail: session.user.email ?? null,
    actorRole: role,
    action: 'assignPrescription',
    entityType: 'prescription',
    entityId: normalizedId,
    metadata: { pharmacyId: normalizedPharmacyId },
  })
  await assignPrescriptionToPharmacy(db, normalizedId, normalizedPharmacyId)
  revalidatePath('/admin')
  revalidatePath('/pharmacy')
}

export async function addStaffAction(email: string, role: string, pharmacyId?: string, riderId?: string) {
  await assertRole('admin')
  if (!isStaffRole(role)) throw new Error('Invalid role')
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) throw new Error('Email required')
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL && role !== 'admin') throw new Error('Cannot change primary admin role')
  const db = await audit('addStaff', 'staff', normalizedEmail, { role, pharmacyId, riderId })
  await addStaff(db, normalizedEmail, role, pharmacyId ?? null, riderId ?? null)
  revalidatePath('/admin')
}

export async function setStaffRoleAction(email: string, role: string) {
  await assertRole('admin')
  if (!isStaffRole(role)) throw new Error('Invalid role')
  const normalizedEmail = normalizeEmail(email)
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL && role !== 'admin') throw new Error('Cannot change primary admin role')
  const db = await audit('setStaffRole', 'staff', normalizedEmail, { role })
  await setStaffRole(db, normalizedEmail, role)
  revalidatePath('/admin')
}

export async function removeStaffAction(email: string) {
  await assertRole('admin')
  const normalizedEmail = normalizeEmail(email)
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL) throw new Error('Cannot remove primary admin')
  const db = await audit('removeStaff', 'staff', normalizedEmail)
  await removeStaff(db, normalizedEmail)
  revalidatePath('/admin')
}

async function adminDb() {
  const { session, role } = await assertRole('admin')
  if (!session.user.email) throw new Error('Admin email required')
  return { db: await getDb(), email: session.user.email, role }
}

export async function approveQualityClaimAction(reportId: number) {
  const { db, email } = await adminDb()
  await approveQualityClaim(db, reportId, email)
  revalidatePath('/admin')
}

export async function addMedicineAction(formData: FormData) {
  const { db, email, role } = await adminDb()
  const id = await addMedicine(db, Object.fromEntries(formData))
  await logAdminAction(db, {
    actorEmail: email,
    actorRole: role,
    action: 'addMedicine',
    entityType: 'medicine',
    entityId: id,
  })
  revalidatePath('/admin')
}

export async function updateMedicineAction(id: string, formData: FormData) {
  const { db, email, role } = await adminDb()
  await updateMedicine(db, id, Object.fromEntries(formData))
  await logAdminAction(db, {
    actorEmail: email,
    actorRole: role,
    action: 'updateMedicine',
    entityType: 'medicine',
    entityId: id,
  })
  revalidatePath('/admin')
}

export async function addPromoAction(formData: FormData) {
  const { db, email, role } = await adminDb()
  const code = await addPromo(db, Object.fromEntries(formData))
  await logAdminAction(db, {
    actorEmail: email,
    actorRole: role,
    action: 'addPromo',
    entityType: 'promo',
    entityId: code,
  })
  revalidatePath('/admin')
}

export async function togglePromoAction(code: string) {
  const db = await audit('togglePromo', 'promo', code)
  await togglePromo(db, code)
  revalidatePath('/admin')
}

export async function expirePromoAction(code: string) {
  const db = await audit('expirePromo', 'promo', code)
  await expirePromo(db, code)
  revalidatePath('/admin')
}

export async function dispatchRiderAction(orderId: number, riderId: string, note?: string) {
  const { db, email } = await adminDb()
  await dispatchRider(db, orderId, riderId, email, note)
  revalidatePath('/admin')
}

export async function settlePharmacyPayoutAction(pharmacyId: string) {
  const { db, email } = await adminDb()
  await settlePharmacyPayout(db, pharmacyId, email)
  revalidatePath('/admin')
}

export async function settleRiderPayoutAction(riderId: string) {
  const { db, email } = await adminDb()
  await settleRiderPayout(db, riderId, email)
  revalidatePath('/admin')
}

export async function settleRiderCashAction(riderId: string) {
  const { db, email } = await adminDb()
  await settleRiderCash(db, riderId, email)
  revalidatePath('/admin')
}
