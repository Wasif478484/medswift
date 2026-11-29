'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import {
  addStaff,
  approveVerification,
  removeStaff,
  requestChanges,
  resolveFlag,
  setStaffRole,
} from '../../src/db/admin'
import { assertRole, isStaffRole } from '../../src/auth-guards'

const PRIMARY_ADMIN_EMAIL = 'admin@medswift.local'
const normalizeEmail = (email: string) => email.trim().toLowerCase()

export async function approve(id: string) {
  await assertRole('admin')
  await approveVerification(await getDb(), id)
  revalidatePath('/admin')
}

export async function requestChangesAction(id: string) {
  await assertRole('admin')
  await requestChanges(await getDb(), id)
  revalidatePath('/admin')
}

export async function resolveFlagAction(id: string) {
  await assertRole('admin')
  await resolveFlag(await getDb(), id)
  revalidatePath('/admin')
}

export async function addStaffAction(email: string, role: string, pharmacyId?: string, riderId?: string) {
  await assertRole('admin')
  if (!isStaffRole(role)) throw new Error('Invalid role')
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) throw new Error('Email required')
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL && role !== 'admin') throw new Error('Cannot change primary admin role')
  await addStaff(await getDb(), normalizedEmail, role, pharmacyId ?? null, riderId ?? null)
  revalidatePath('/admin')
}

export async function setStaffRoleAction(email: string, role: string) {
  await assertRole('admin')
  if (!isStaffRole(role)) throw new Error('Invalid role')
  const normalizedEmail = normalizeEmail(email)
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL && role !== 'admin') throw new Error('Cannot change primary admin role')
  await setStaffRole(await getDb(), normalizedEmail, role)
  revalidatePath('/admin')
}

export async function removeStaffAction(email: string) {
  await assertRole('admin')
  const normalizedEmail = normalizeEmail(email)
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL) throw new Error('Cannot remove primary admin')
  await removeStaff(await getDb(), normalizedEmail)
  revalidatePath('/admin')
}
