import { eq } from 'drizzle-orm'
import { riders } from './schema'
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
