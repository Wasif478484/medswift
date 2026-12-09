import { randomUUID } from 'node:crypto'
import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import {
  flags,
  medicines,
  orders,
  pharmacies,
  promoCodes,
  qualityReports,
  riderApplications,
  riders,
  staff,
  verifications,
} from './schema'
import { logAudit } from './audit'
import { assignPrescription } from './prescriptions'
import type { Db } from './types'
import { isStaffRole, type StaffRole } from '../auth-guards'
import { AREAS, type AreaId } from '../data'

const PRIMARY_ADMIN_EMAIL = 'admin@medswift.local'

// Approximate Karachi area centers. The app has no real pharmacy coordinates yet,
// so distances derived from these are estimates until an applicant supplies one.
const AREA_CENTERS: Record<AreaId, { lat: number; lng: number }> = {
  gulshan: { lat: 24.9205, lng: 67.0971 },
  dha: { lat: 24.8029, lng: 67.0626 },
  clifton: { lat: 24.8138, lng: 67.03 },
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 10) / 10
}

function resolveAreaId(area: string): AreaId | null {
  const value = area.trim().toLowerCase()
  const exact = AREAS.find((candidate) => candidate.id === value)
  if (exact) return exact.id
  // Legacy rows store free text such as "Gulshan Block 4".
  return (
    AREAS.find(
      (candidate) => value.includes(candidate.id) || value.includes(candidate.short.toLowerCase()),
    )?.id ?? null
  )
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'pharmacy'
}

function monogramFor(name: string) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return initials || 'PH'
}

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

export async function logAdminAction(db: Db, entry: AdminAuditEntry) {
  await logAudit(db, entry)
}

export async function assignPrescriptionToPharmacy(db: Db, id: string, pharmacyId: string) {
  await assignPrescription(db, id, pharmacyId)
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

export async function listRiderApplications(db: Db, status?: string) {
  if (status) return db.select().from(riderApplications).where(eq(riderApplications.status, status))
  return db.select().from(riderApplications)
}

export async function approvePharmacyVerification(db: Db, id: string, actorEmail: string) {
  await db.transaction(async (tx) => {
    const verification = await tx
      .select()
      .from(verifications)
      .where(eq(verifications.id, id))
      .then((rows) => rows[0])
    if (!verification) throw new Error('Verification not found')
    if (verification.status !== 'pending' && verification.status !== 'changesRequested') {
      throw new Error('Verification is not awaiting approval')
    }
    const applicantEmail = normalizeEmail(verification.applicantEmail ?? '')
    if (!applicantEmail) throw new Error('Verification has no applicant email')
    if (applicantEmail === PRIMARY_ADMIN_EMAIL) throw new Error('Cannot change primary admin role')
    const areaId = resolveAreaId(verification.area)
    if (!areaId) throw new Error('Unknown area on verification')
    const center = AREA_CENTERS[areaId]
    const distances = Object.fromEntries(
      AREAS.map((area) => [area.id, haversineKm(center, AREA_CENTERS[area.id])]),
    ) as Record<AreaId, number>

    const base = slugify(verification.pharmacy)
    let pharmacyId = ''
    do {
      pharmacyId = `${base}-${randomUUID().replace(/-/g, '').slice(0, 6)}`
    } while (
      await tx
        .select({ id: pharmacies.id })
        .from(pharmacies)
        .where(eq(pharmacies.id, pharmacyId))
        .then((rows) => rows.length > 0)
    )

    await tx.insert(pharmacies).values({
      id: pharmacyId,
      name: verification.pharmacy,
      monogram: monogramFor(verification.pharmacy),
      area: verification.area,
      address: verification.address ?? verification.area,
      rating: 0,
      reviews: 0,
      open: true,
      hours: 'Hours not set',
      verified: true,
      distances,
      // Distances are area-center approximations; lat/lng stay null until real coordinates exist.
      lat: null,
      lng: null,
      phone: verification.phone,
      licenseNumber: verification.licence,
      licenseExpiry: null,
      commissionRate: 0.1,
      qualityStrikes: 0,
      suspended: false,
    })

    await tx
      .insert(staff)
      .values({ email: applicantEmail, role: 'pharmacy', pharmacyId })
      .onConflictDoUpdate({
        target: staff.email,
        set: { role: 'pharmacy', pharmacyId, riderId: null },
      })

    await tx.update(verifications).set({ status: 'approved' }).where(eq(verifications.id, id))

    await logAudit(tx as Db, {
      actorEmail,
      actorRole: 'admin',
      action: 'approvePharmacyVerification',
      entityType: 'verification',
      entityId: id,
      metadata: { pharmacyId, applicantEmail, area: verification.area },
    })
  })
}

export async function approveRiderApplication(db: Db, id: string, actorEmail: string) {
  await db.transaction(async (tx) => {
    const application = await tx
      .select()
      .from(riderApplications)
      .where(eq(riderApplications.id, id))
      .then((rows) => rows[0])
    if (!application) throw new Error('Rider application not found')
    if (application.status !== 'pending') throw new Error('Rider application is not pending')
    const email = normalizeEmail(application.applicantEmail)
    if (!email) throw new Error('Rider application has no applicant email')
    if (email === PRIMARY_ADMIN_EMAIL) throw new Error('Cannot change primary admin role')

    const riderId = `rider-${randomUUID()}`
    await tx.insert(riders).values({
      id: riderId,
      email,
      name: application.name,
      phone: application.phone,
      vehicleType: application.vehicleType,
      vehicleNumber: application.vehicleNumber,
      online: false,
      unpaidEarnings: 0,
      totalEarnings: 0,
    })

    await tx
      .insert(staff)
      .values({ email, role: 'rider', riderId })
      .onConflictDoUpdate({
        target: staff.email,
        set: { role: 'rider', riderId, pharmacyId: null },
      })

    await tx
      .update(riderApplications)
      .set({ status: 'approved', reviewedBy: actorEmail, reviewedAt: new Date() })
      .where(eq(riderApplications.id, id))

    await logAudit(tx as Db, {
      actorEmail,
      actorRole: 'admin',
      action: 'approveRiderApplication',
      entityType: 'riderApplication',
      entityId: id,
      metadata: { riderId, applicantEmail: email },
    })
  })
}

export async function rejectRiderApplication(db: Db, id: string, actorEmail: string, reason?: string) {
  const application = await db
    .select()
    .from(riderApplications)
    .where(eq(riderApplications.id, id))
    .then((rows) => rows[0])
  if (!application) throw new Error('Rider application not found')
  if (application.status !== 'pending') throw new Error('Rider application is not pending')

  const note = reason?.trim()
  await db
    .update(riderApplications)
    .set({
      status: 'rejected',
      notes: note ? note.slice(0, 500) : application.notes,
      reviewedBy: actorEmail,
      reviewedAt: new Date(),
    })
    .where(eq(riderApplications.id, id))

  await logAudit(db, {
    actorEmail,
    actorRole: 'admin',
    action: 'rejectRiderApplication',
    entityType: 'riderApplication',
    entityId: id,
    metadata: { applicantEmail: application.applicantEmail, reason: note ?? null },
  })
}

export async function listQualityReports(db: Db) {
  return db
    .select({
      id: qualityReports.id,
      orderId: qualityReports.orderId,
      pharmacyId: qualityReports.pharmacyId,
      pharmacyName: pharmacies.name,
      reason: qualityReports.reason,
      notes: qualityReports.notes,
      photoUrl: qualityReports.photoUrl,
      status: qualityReports.status,
      createdAt: qualityReports.createdAt,
    })
    .from(qualityReports)
    .leftJoin(pharmacies, eq(pharmacies.id, qualityReports.pharmacyId))
    .orderBy(desc(qualityReports.createdAt))
}

const MEDICINE_TONES = ['blue', 'red', 'green', 'amber'] as const
type RawInput = Record<string, unknown>

function parseInput(raw: RawInput) {
  const text = (key: string, required = true) => {
    const value = String(raw[key] ?? '').trim()
    if (required && !value) throw new Error(`${key} is required`)
    return value
  }
  const integer = (key: string) => {
    if (raw[key] === '' || raw[key] == null) return null
    const value = Number(raw[key])
    if (!Number.isInteger(value) || value < 0) throw new Error(`${key} must be a non-negative integer`)
    return value
  }
  return { text, integer }
}

export function parseMedicineInput(raw: RawInput) {
  const { text } = parseInput(raw)
  const tone = text('tone')
  if (!(MEDICINE_TONES as readonly string[]).includes(tone)) throw new Error('Invalid tone')
  return {
    name: text('name'),
    brand: text('brand'),
    salt: text('salt'),
    strength: text('strength'),
    form: text('form'),
    pack: text('pack'),
    category: text('category'),
    rx: raw.rx === true || raw.rx === 'on' || raw.rx === 'true',
    tone,
    manufacturer: text('manufacturer', false) || null,
    description: text('description', false) || null,
    storageInstructions: text('storageInstructions', false) || null,
  }
}

export async function listMedicines(db: Db) {
  return db.select().from(medicines).orderBy(medicines.name)
}

export async function addMedicine(db: Db, raw: RawInput) {
  const input = parseMedicineInput(raw)
  const id = `${slugify(input.name)}-${randomUUID()}`
  await db.insert(medicines).values({ id, ...input })
  return id
}

export async function updateMedicine(db: Db, id: string, raw: RawInput) {
  const updated = await db
    .update(medicines)
    .set(parseMedicineInput(raw))
    .where(eq(medicines.id, id))
    .returning()
  if (!updated.length) throw new Error('Medicine not found')
}

export function parsePromoInput(raw: RawInput) {
  const { text, integer } = parseInput(raw)
  const code = text('code').toUpperCase()
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) throw new Error('Code must be 3-24 letters, digits, - or _')
  const discountType = text('discountType')
  if (discountType !== 'percent' && discountType !== 'fixed') throw new Error('Invalid discount type')
  const discountValue = integer('discountValue') ?? 0
  if (discountType === 'percent' && discountValue > 100) throw new Error('Percent discount cannot exceed 100')
  const expiresAt = text('expiresAt', false) ? new Date(text('expiresAt', false)) : null
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new Error('Invalid expiry date')
  return {
    code,
    discountType,
    discountValue,
    maxDiscount: integer('maxDiscount'),
    minOrder: integer('minOrder'),
    expiresAt,
  }
}

export async function listPromoCodes(db: Db) {
  return db.select().from(promoCodes).orderBy(promoCodes.code)
}

export async function addPromo(db: Db, raw: RawInput) {
  const input = parsePromoInput(raw)
  await db.insert(promoCodes).values(input)
  return input.code
}

export async function togglePromo(db: Db, code: string) {
  const rows = await db
    .update(promoCodes)
    .set({ active: sql`not ${promoCodes.active}` })
    .where(eq(promoCodes.code, code))
    .returning()
  if (!rows.length) throw new Error('Promo code not found')
  return rows[0].active
}

export async function expirePromo(db: Db, code: string) {
  const rows = await db
    .update(promoCodes)
    .set({ expiresAt: new Date() })
    .where(eq(promoCodes.code, code))
    .returning()
  if (!rows.length) throw new Error('Promo code not found')
}

export async function listReadyUnassignedOrders(db: Db) {
  return db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      area: orders.area,
      pharmacyName: pharmacies.name,
      total: orders.total,
      placedAt: orders.placedAt,
    })
    .from(orders)
    .leftJoin(pharmacies, eq(pharmacies.id, orders.pharmacyId))
    .where(and(eq(orders.status, 3), isNull(orders.riderId)))
    .orderBy(orders.placedAt)
}

export async function listOnlineRiders(db: Db) {
  return db
    .select({ id: riders.id, name: riders.name, email: riders.email })
    .from(riders)
    .where(eq(riders.online, true))
    .orderBy(riders.name)
}

// Assigns a rider without changing status; the rider still accepts via the normal flow.
export async function dispatchRider(
  db: Db,
  orderId: number,
  riderId: string,
  actorEmail: string,
  note?: string,
) {
  const [rider] = await db
    .select()
    .from(riders)
    .where(and(eq(riders.id, riderId), eq(riders.online, true)))
  if (!rider) throw new Error('Rider is not online')
  const updated = await db
    .update(orders)
    .set({ riderId })
    .where(and(eq(orders.id, orderId), eq(orders.status, 3), isNull(orders.riderId)))
    .returning()
  if (!updated.length) throw new Error('Order is not awaiting dispatch')
  await logAudit(db, {
    actorEmail,
    actorRole: 'admin',
    action: 'dispatchRider',
    entityType: 'order',
    entityId: String(orderId),
    metadata: { riderId, note: note?.trim() || null },
  })
}

