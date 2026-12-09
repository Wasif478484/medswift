'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { assertRole } from '../../src/auth-guards'
import { getDb } from '../../src/db/client'
import { getOrder, listReadyOrders, riderAccept, riderAdvance } from '../../src/db/orders'
import { orders as ordersTable } from '../../src/db/schema'

type ActionResult = { ok: true } | { ok: false; error: string }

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
  const result = await riderAccept(await getDb(), orderId, identity.riderId, { sealConfirmed: true })
  if (!result) return { ok: false, error: 'Could not accept this pickup.' }
  revalidatePath('/rider')
  return { ok: true }
}

export async function advanceRiderJob(orderId: number, otp: string): Promise<ActionResult> {
  const { identity } = await assertRole('rider')
  if (!identity?.riderId) return { ok: false, error: 'Forbidden' }
  if (!/^\d{4}$/.test(otp)) return { ok: false, error: 'Enter the 4-digit code the customer gave you.' }
  const result = await riderAdvance(await getDb(), orderId, identity.riderId, { otp })
  if (!result) return { ok: false, error: 'Incorrect delivery code. Check it with the customer.' }
  revalidatePath('/rider')
  return { ok: true }
}
