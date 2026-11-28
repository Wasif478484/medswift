'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { pharmacyAction } from '../../src/db/orders'
import { setPrescriptionStatus } from '../../src/db/prescriptions'

export async function runPharmacyAction(orderId: number, action: 'accept' | 'reject' | 'ready' | 'complete') {
  await pharmacyAction(await getDb(), orderId, action)
  revalidatePath('/pharmacy')
}

export async function approvePrescription(id: string) {
  await setPrescriptionStatus(await getDb(), id, 'approved')
  revalidatePath('/pharmacy')
}

export async function rejectPrescription(id: string) {
  await setPrescriptionStatus(await getDb(), id, 'rejected')
  revalidatePath('/pharmacy')
}
