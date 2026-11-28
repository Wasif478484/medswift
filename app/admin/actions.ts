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
import { assertRole } from '../../src/auth-guards'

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
  await addStaff(await getDb(), email, role, pharmacyId ?? null, riderId ?? null)
  revalidatePath('/admin')
}

export async function setStaffRoleAction(email: string, role: string) {
  await assertRole('admin')
  await setStaffRole(await getDb(), email, role)
  revalidatePath('/admin')
}

export async function removeStaffAction(email: string) {
  await assertRole('admin')
  if (email === 'admin@medswift.local') throw new Error('Cannot remove primary admin')
  await removeStaff(await getDb(), email)
  revalidatePath('/admin')
}
