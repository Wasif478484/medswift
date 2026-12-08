'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import {
  addStaff,
  approvePharmacyVerification,
  approveRiderApplication,
  assignPrescriptionToPharmacy,
  logAdminAction,
  rejectRiderApplication,
  removeStaff,
  requestChanges,
  resolveFlag,
  setStaffRole,
} from '../../src/db/admin'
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
