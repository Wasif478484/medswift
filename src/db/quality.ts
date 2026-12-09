import { eq, sql } from 'drizzle-orm'
import { auditLog, orders, pharmacies, qualityReports } from './schema'
import type { Db } from './types'

export const QUALITY_REASONS = ['wrong_brand', 'wrong_medicine', 'expired', 'damaged_seal'] as const
export type QualityReason = (typeof QUALITY_REASONS)[number]

export function isQualityReason(value: unknown): value is QualityReason {
  return typeof value === 'string' && (QUALITY_REASONS as readonly string[]).includes(value)
}

export async function createQualityReport(db: Db, input: {
  orderId: number
  customerEmail: string
  pharmacyId: string
  reason: QualityReason
  notes?: string | null
  photoUrl?: string | null
}) {
  return db.insert(qualityReports).values({
    orderId: input.orderId,
    customerEmail: input.customerEmail,
    pharmacyId: input.pharmacyId,
    reason: input.reason,
    notes: input.notes ?? null,
    photoUrl: input.photoUrl ?? null,
  }).returning().then((r) => r[0])
}

// 3 reported + approved claims suspend a pharmacy and flag the order for refund.
export async function approveQualityClaim(db: Db, reportId: number, actorEmail: string) {
  return db.transaction(async (tx) => {
    const [report] = await tx.select().from(qualityReports).where(eq(qualityReports.id, reportId))
    if (!report) throw new Error('Report not found')
    if (report.status !== 'open') throw new Error('Report already reviewed')

    await tx.update(qualityReports).set({ status: 'approved' }).where(eq(qualityReports.id, reportId))
    if (report.orderId) {
      await tx.update(orders).set({ paymentStatus: 'refunded' }).where(eq(orders.id, report.orderId))
    }
    if (report.pharmacyId) {
      await tx
        .update(pharmacies)
        .set({
          qualityStrikes: sql`${pharmacies.qualityStrikes} + 1`,
          suspended: sql`${pharmacies.qualityStrikes} + 1 >= 3`,
        })
        .where(eq(pharmacies.id, report.pharmacyId))
    }
    await tx.insert(auditLog).values({
      actorEmail,
      actorRole: 'admin',
      action: 'qualityClaimApproved',
      entityType: 'quality_report',
      entityId: String(reportId),
      metadata: { pharmacyId: report.pharmacyId, orderId: report.orderId },
    })
    return { ok: true }
  })
}
