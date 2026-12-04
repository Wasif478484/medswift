import { eq } from 'drizzle-orm'
import { flags, prescriptions, staff, verifications } from './schema'
import { logAudit } from './audit'
import type { Db } from './types'
import { isStaffRole, type StaffRole } from '../auth-guards'

export async function listVerifications(db: Db, status = 'pending') {
  return db.select().from(verifications).where(eq(verifications.status, status))
}

export async function listAllVerifications(db: Db) {
  return db.select().from(verifications)
}

export async function approveVerification(db: Db, id: string) {
  await db.update(verifications).set({ status: 'approved' }).where(eq(verifications.id, id))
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

export interface AdminAuditEntry {
  actorEmail?: string | null
  actorRole?: string | null
  action: string
  entityType: string
  entityId?: string | null
  metadata?: Record<string, unknown>
}

// Writes the same audit_log shape as src/db/audit.ts; kept local so admin ops do not
// depend on that helper shipping. shortcut: duplicate insert, merge into logAudit when available.
export async function logAdminAction(db: Db, entry: AdminAuditEntry) {
  await logAudit(db, entry)
}

// shortcut: mirrors the planned prescriptions.assignPrescription helper, which is not
// available yet; switch to that import once it ships.
export async function assignPrescriptionToPharmacy(db: Db, id: string, pharmacyId: string) {
  await db.update(prescriptions).set({ assignedPharmacyId: pharmacyId }).where(eq(prescriptions.id, id))
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function validateStaffRole(role: string): StaffRole {
  if (!isStaffRole(role)) throw new Error(`Invalid role: ${role}`)
  return role
}

export async function setStaffRole(db: Db, email: string, role: string) {
  const normalizedEmail = normalizeEmail(email)
  const normalizedRole = validateStaffRole(role)
  await db.update(staff).set({ role: normalizedRole }).where(eq(staff.email, normalizedEmail))
}

export async function addStaff(db: Db, email: string, role: string, pharmacyId?: string | null, riderId?: string | null) {
  const normalizedEmail = normalizeEmail(email)
  const normalizedRole = validateStaffRole(role)
  await db
    .insert(staff)
    .values({ email: normalizedEmail, role: normalizedRole, pharmacyId: pharmacyId ?? null, riderId: riderId ?? null })
    .onConflictDoUpdate({
      target: staff.email,
      set: { role: normalizedRole, pharmacyId: pharmacyId ?? null, riderId: riderId ?? null },
    })
}

export async function removeStaff(db: Db, email: string) {
  await db.delete(staff).where(eq(staff.email, normalizeEmail(email)))
}

