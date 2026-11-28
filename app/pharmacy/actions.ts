'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../src/db/client'
import { pharmacyAction } from '../../src/db/orders'
import { setPrescriptionStatus } from '../../src/db/prescriptions'
import { assertRole } from '../../src/auth-guards'
import { pharmacies, stockEntries } from '../../src/db/schema'

export async function runPharmacyAction(orderId: number, action: 'accept' | 'reject' | 'ready' | 'complete') {
  const { session } = await assertRole('pharmacy')
  const db = await getDb()
  // reject now re-routes; all other actions must belong to this pharmacy.
  const order = await pharmacyAction(db, orderId, action)
  if (order && order.pharmacy?.id !== session.user.pharmacyId) throw new Error('Forbidden')
  revalidatePath('/pharmacy')
  revalidatePath('/admin')
  return order
}

export async function approvePrescription(id: string) {
  await assertRole('pharmacy')
  await setPrescriptionStatus(await getDb(), id, 'approved')
  revalidatePath('/pharmacy')
}

export async function rejectPrescription(id: string) {
  await assertRole('pharmacy')
  await setPrescriptionStatus(await getDb(), id, 'rejected')
  revalidatePath('/pharmacy')
}

export async function setStoreStatus(open: boolean) {
  const { session } = await assertRole('pharmacy')
  await (await getDb()).update(pharmacies).set({ open }).where(eq(pharmacies.id, session.user.pharmacyId ?? ''))
  revalidatePath('/pharmacy')
}

export async function updateStock(medicineId: string, qty: number, price: number) {
  const { session } = await assertRole('pharmacy')
  if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
    throw new Error('Invalid stock values')
  }
  const db = await getDb()
  await db
    .update(stockEntries)
    .set({ qty: Math.floor(qty), price: Math.floor(price) })
    .where(and(eq(stockEntries.pharmacyId, session.user.pharmacyId ?? ''), eq(stockEntries.medicineId, medicineId)))
  revalidatePath('/pharmacy')
}
