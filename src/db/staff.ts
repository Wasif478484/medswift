import { eq } from 'drizzle-orm'
import { staff } from './schema'
import type { Db } from './types'

export async function isStaffAllowed(db: Db, email: string | null | undefined) {
  if (!email) return false
  const rows = await db.select().from(staff).where(eq(staff.email, email))
  return rows.length > 0
}

export async function getStaffRole(db: Db, email: string | null | undefined) {
  if (!email) return null
  const rows = await db.select().from(staff).where(eq(staff.email, email.trim().toLowerCase()))
  return rows[0] ?? null
}

export async function registerPushToken(
  db: Db,
  email: string,
  token: string,
  platform: string,
) {
  await db
    .update(staff)
    .set({ pushToken: token, pushPlatform: platform })
    .where(eq(staff.email, email))
}
