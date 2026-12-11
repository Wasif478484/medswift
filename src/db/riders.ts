import { eq } from 'drizzle-orm'
import { auditLog, riders } from './schema'
import type { Db } from './types'

export async function getRider(db: Db, riderId: string) {
  return db.select().from(riders).where(eq(riders.id, riderId)).then((r) => r[0] ?? null)
}

export async function setRiderOnline(db: Db, riderId: string, online: boolean) {
  await db.update(riders).set({ online }).where(eq(riders.id, riderId))
}

export async function updateRiderLocation(db: Db, riderId: string, lat: number, lng: number) {
  await db
    .update(riders)
    .set({ currentLat: lat, currentLng: lng, lastLocationAt: new Date() })
    .where(eq(riders.id, riderId))
}

// Admin settles the cash a rider collected on COD deliveries.
export async function settleRiderCash(db: Db, riderId: string, actorEmail: string) {
  const rider = await getRider(db, riderId)
  if (!rider) throw new Error('Rider not found')
  const amount = rider.cashInHand
  await db.transaction(async (tx) => {
    await tx.update(riders).set({ cashInHand: 0 }).where(eq(riders.id, riderId))
    await tx.insert(auditLog).values({
      actorEmail,
      actorRole: 'admin',
      action: 'riderCashSettled',
      entityType: 'rider',
      entityId: riderId,
      metadata: { amount },
    })
  })
  return { settled: amount }
}
