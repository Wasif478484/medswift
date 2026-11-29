'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { listReadyOrders, riderAccept, riderAdvance } from '../../src/db/orders'
import { assertRole } from '../../src/auth-guards'

export async function listReadyOrdersAction() {
  await assertRole('rider')
  const orders = await listReadyOrders(await getDb())
  revalidatePath('/rider')
  return orders
}

export async function acceptRiderJob(orderId: number) {
  await assertRole('rider')
  await riderAccept(await getDb(), orderId)
  revalidatePath('/rider')
}

export async function advanceRiderJob(orderId: number) {
  await assertRole('rider')
  await riderAdvance(await getDb(), orderId)
  revalidatePath('/rider')
}
