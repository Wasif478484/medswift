import { eq } from 'drizzle-orm'
import { prescriptions } from './schema'
import type { Db } from './types'

export async function listPrescriptions(db: Db, status?: string) {
  if (status) return db.select().from(prescriptions).where(eq(prescriptions.status, status))
  return db.select().from(prescriptions)
}

export async function createPrescription(db: Db, id: string, fileName: string, url: string) {
  await db.insert(prescriptions).values({ id, fileName, url, status: 'pending' })
  return db.select().from(prescriptions).where(eq(prescriptions.id, id)).then((r) => r[0])
}

export async function setPrescriptionStatus(db: Db, id: string, status: string) {
  await db.update(prescriptions).set({ status }).where(eq(prescriptions.id, id))
}
