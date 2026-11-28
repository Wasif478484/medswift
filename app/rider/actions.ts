'use server'

import { revalidatePath } from 'next/cache'
import { getDb } from '../../src/db/client'
import { listReadyOrders, riderAccept, riderAdvance } from '../../src/db/orders'

export async function listReadyOrdersAction() {
  return listReadyOrders(await getDb())
}

export async function acceptRiderJob(orderId: number) {
  await riderAccept(await getDb(), orderId)
  revalidatePath('/rider')
}

export async function advanceRiderJob(orderId: number) {
  await riderAdvance(await getDb(), orderId)
  revalidatePath('/rider')
}
