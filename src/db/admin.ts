import { eq } from 'drizzle-orm'
import { flags, staff, verifications } from './schema'
import type { Db } from './types'

export async function listVerifications(db: Db, status = 'pending') {
  return db.select().from(verifications).where(eq(verifications.status, status))
}

export async function listAllVerifications(db: Db) {
  return db.select().from(verifications)
}

export async function approveVerification(db: Db, id: string) {
  await db.delete(verifications).where(eq(verifications.id, id))
}

export async function requestChanges(db: Db, id: string) {
  await db.update(verifications).set({ status: 'changesRequested' }).where(eq(verifications.id, id))
}

export async function listFlags(db: Db, resolved = false) {
  return db.select().from(flags).where(eq(flags.resolved, resolved))
}

export async function resolveFlag(db: Db, id: string) {
  await db.update(flags).set({ resolved: true }).where(eq(flags.id, id))
}

export async function listStaff(db: Db) {
  return db.select().from(staff)
}

export async function setStaffRole(db: Db, email: string, role: string) {
  await db.update(staff).set({ role }).where(eq(staff.email, email))
}

export async function addStaff(db: Db, email: string, role: string, pharmacyId?: string | null, riderId?: string | null) {
  await db
    .insert(staff)
    .values({ email, role, pharmacyId: pharmacyId ?? null, riderId: riderId ?? null })
    .onConflictDoUpdate({
      target: staff.email,
      set: { role, pharmacyId: pharmacyId ?? null, riderId: riderId ?? null },
    })
}

export async function removeStaff(db: Db, email: string) {
  await db.delete(staff).where(eq(staff.email, email))
}
