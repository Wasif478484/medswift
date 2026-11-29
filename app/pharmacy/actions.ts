'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../src/db/client'
import { getOrder, pharmacyAction } from '../../src/db/orders'
import { assertRole } from '../../src/auth-guards'
import { pharmacies, stockEntries } from '../../src/db/schema'

export async function runPharmacyAction(orderId: number, action: 'accept' | 'reject' | 'ready' | 'complete') {
  const { session } = await assertRole('pharmacy')
  const pharmacyId = session.user.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  const db = await getDb()
  // Ownership must be checked BEFORE mutating; a reject re-routes the order afterwards.
  const order = await getOrder(db, orderId)
  if (!order) throw new Error('Order not found')
  if (order.pharmacy?.id !== pharmacyId) throw new Error('Forbidden')
  const result = await pharmacyAction(db, orderId, action)
  revalidatePath('/pharmacy')
  revalidatePath('/admin')
  return result
}

export async function setStoreStatus(open: boolean) {
  const { session } = await assertRole('pharmacy')
  const pharmacyId = session.user.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  await (await getDb()).update(pharmacies).set({ open }).where(eq(pharmacies.id, pharmacyId))
  revalidatePath('/pharmacy')
}

export async function updateStock(medicineId: string, qty: number, price: number) {
  const { session } = await assertRole('pharmacy')
  const pharmacyId = session.user.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
    throw new Error('Invalid stock values')
  }
  const db = await getDb()
  await db
    .update(stockEntries)
    .set({ qty: Math.floor(qty), price: Math.floor(price) })
    .where(and(eq(stockEntries.pharmacyId, pharmacyId), eq(stockEntries.medicineId, medicineId)))
  revalidatePath('/pharmacy')
}

