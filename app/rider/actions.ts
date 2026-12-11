'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { assertRole } from '../../src/auth-guards'
import { getDb } from '../../src/db/client'
import { getOrder, listReadyOrders, riderAccept, riderAdvance } from '../../src/db/orders'
import { getRider } from '../../src/db/riders'
import { orders as ordersTable } from '../../src/db/schema'

type ActionResult = { ok: true; cashInHand?: number } | { ok: false; error: string }

export async function listReadyOrdersAction() {
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) throw new Error('Forbidden')
  const db = await getDb()
  const assigned = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(and(eq(ordersTable.status, 4), eq(ordersTable.riderId, identity.riderId)))
  const [ready, active] = await Promise.all([
    listReadyOrders(db),
    Promise.all(assigned.map((row) => getOrder(db, row.id))),
  ])
  revalidatePath('/rider')
  return [...ready, ...active.filter(Boolean)]
}

export async function acceptRiderJob(orderId: number, sealConfirmed: boolean): Promise<ActionResult> {
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) return { ok: false, error: 'Forbidden' }
  if (sealConfirmed !== true) return { ok: false, error: 'Confirm the seal is intact.' }
  const db = await getDb()
  let result
  try {
    result = await riderAccept(db, orderId, identity.riderId, { sealConfirmed: true })
  } catch (err) {
    // Cash cap and other policy blocks must reach the rider as a clear message.
    return { ok: false, error: (err as Error).message }
  }
  if (!result) return { ok: false, error: 'Could not accept this pickup.' }
  revalidatePath('/rider')
  const rider = await getRider(db, identity.riderId)
  return { ok: true, cashInHand: rider?.cashInHand ?? 0 }
}

export async function advanceRiderJob(orderId: number, otp: string): Promise<ActionResult> {
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) return { ok: false, error: 'Forbidden' }
  if (!/^\d{4}$/.test(otp)) return { ok: false, error: 'Enter the 4-digit code the customer gave you.' }
  const db = await getDb()
  const result = await riderAdvance(db, orderId, identity.riderId, { otp })
  if (!result) return { ok: false, error: 'Incorrect delivery code. Check it with the customer.' }
  revalidatePath('/rider')
  const rider = await getRider(db, identity.riderId)
  return { ok: true, cashInHand: rider?.cashInHand ?? 0 }
}
