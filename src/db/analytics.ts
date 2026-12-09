import { and, count, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { auditLog, orders, pharmacies, riders, searchMisses } from './schema'
import { logAudit } from './audit'
import type { Db } from './types'

// Only collected orders count as revenue; pending/refunded orders never do.
const PAID_STATUSES = ['paid', 'delivered'] as const

export async function getAdminAnalytics(db: Db) {
  const [agg] = await db
    .select({
      gmv: sql<number>`coalesce(sum(${orders.total}), 0)`,
      commission: sql<number>`coalesce(sum(${orders.commissionAmount}), 0)`,
      aov: sql<number>`coalesce(avg(${orders.total}), 0)`,
      paidCount: sql<number>`count(*)`,
      reroutedCount: sql<number>`coalesce(sum(case when ${orders.rerouted} then 1 else 0 end), 0)`,
    })
    .from(orders)
    .where(inArray(orders.paymentStatus, [...PAID_STATUSES]))

  const topMisses = await db
    .select({ query: searchMisses.query, searches: count() })
    .from(searchMisses)
    .groupBy(searchMisses.query)
    .orderBy(desc(count()))
    .limit(10)

  const paidCount = Number(agg?.paidCount ?? 0)
  const reroutedCount = Number(agg?.reroutedCount ?? 0)
  return {
    gmv: Number(agg?.gmv ?? 0),
    commission: Number(agg?.commission ?? 0),
    aov: Number(agg?.aov ?? 0),
    rejectionRate: paidCount ? Math.round((reroutedCount / paidCount) * 1000) / 10 : 0,
    paidCount,
    reroutedCount,
    topMisses,
  }
}

export async function getAdminPayouts(db: Db) {
  const pharmacyPayouts = await db
    .select({
      id: pharmacies.id,
      name: pharmacies.name,
      amount: sql<number>`coalesce(sum(${orders.subtotal} - ${orders.commissionAmount}), 0)`,
    })
    .from(pharmacies)
    .leftJoin(
      orders,
      and(
        eq(orders.pharmacyId, pharmacies.id),
        inArray(orders.paymentStatus, [...PAID_STATUSES]),
        eq(orders.payoutSettled, false),
      ),
    )
    .groupBy(pharmacies.id, pharmacies.name)
    .orderBy(pharmacies.name)

  const riderPayouts = await db
    .select({ id: riders.id, name: riders.name, amount: riders.unpaidEarnings })
    .from(riders)
    .where(gt(riders.unpaidEarnings, 0))
    .orderBy(riders.name)

  return {
    pharmacies: pharmacyPayouts.map((p) => ({ ...p, amount: Number(p.amount) })),
    riders: riderPayouts,
  }
}

export async function settlePharmacyPayout(db: Db, pharmacyId: string, actorEmail: string) {
  const settled = await db
    .update(orders)
    .set({ payoutSettled: true })
    .where(
      and(
        eq(orders.pharmacyId, pharmacyId),
        inArray(orders.paymentStatus, [...PAID_STATUSES]),
        eq(orders.payoutSettled, false),
      ),
    )
    .returning()
  await logAudit(db, {
    actorEmail,
    actorRole: 'admin',
    action: 'settlePharmacyPayout',
    entityType: 'pharmacy',
    entityId: pharmacyId,
    metadata: { orderIds: settled.map((o) => o.id) },
  })
  return settled.length
}

export async function settleRiderPayout(db: Db, riderId: string, actorEmail: string) {
  const settled = await db
    .update(riders)
    .set({ unpaidEarnings: 0 })
    .where(and(eq(riders.id, riderId), gt(riders.unpaidEarnings, 0)))
    .returning()
  await logAudit(db, {
    actorEmail,
    actorRole: 'admin',
    action: 'settleRiderPayout',
    entityType: 'rider',
    entityId: riderId,
  })
  return settled.length
}

export async function listAuditLog(db: Db) {
  return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(200)
}
