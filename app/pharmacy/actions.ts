'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { pharmacyAction } from '../../src/db/orders'

export async function runPharmacyAction(orderId: number, action: 'accept' | 'reject' | 'ready' | 'complete') {
  await pharmacyAction(await getDb(), orderId, action)
  revalidatePath('/pharmacy')
}
