import { eq } from 'drizzle-orm'
import { flags, verifications } from './schema'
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
