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
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) throw new Error('Forbidden')
  await riderAccept(await getDb(), orderId, identity.riderId)
  revalidatePath('/rider')
}

export async function advanceRiderJob(orderId: number) {
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) throw new Error('Forbidden')
  await riderAdvance(await getDb(), orderId, identity.riderId)
  revalidatePath('/rider')
}

