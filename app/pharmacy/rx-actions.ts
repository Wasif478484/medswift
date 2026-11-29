'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { setPrescriptionStatus } from '../../src/db/prescriptions'
import { assertRole } from '../../src/auth-guards'

function revalidateRx() {
  revalidatePath('/pharmacy')
  revalidatePath('/account')
  revalidatePath('/rx')
}

export async function approvePrescription(id: string, notes?: string, alternatives?: string) {
  await assertRole('pharmacy', 'admin')
  await setPrescriptionStatus(
    await getDb(),
    id,
    'approved',
    notes === undefined ? undefined : (notes.trim() || null),
    alternatives === undefined ? undefined : (alternatives.trim() || null),
  )
  revalidateRx()
}

export async function rejectPrescription(id: string, notes?: string) {
  await assertRole('pharmacy', 'admin')
  await setPrescriptionStatus(
    await getDb(),
    id,
    'rejected',
    notes === undefined ? undefined : (notes.trim() || null),
  )
  revalidateRx()
}
