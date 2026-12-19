import { and, count, desc, eq, gt, inArray, or, sql } from 'drizzle-orm'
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

  const [codPending] = await db
    .select({
      count: sql<number>`count(*)`,
      value: sql<number>`coalesce(sum(${orders.total}), 0)`,
    })
    .from(orders)
    .where(eq(orders.paymentStatus, 'cod_pending'))

  const dailyGmv = await db
    .select({
      day: sql<string>`to_char(${orders.placedAt}, 'YYYY-MM-DD')`,
      gmv: sql<number>`coalesce(sum(${orders.total}), 0)`,
      orders: count(),
    })
    .from(orders)
    .where(inArray(orders.paymentStatus, [...PAID_STATUSES]))
    .groupBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${orders.placedAt}, 'YYYY-MM-DD')`)
    .limit(14)

  const statusCounts = await db
    .select({ status: orders.status, count: count() })
    .from(orders)
    .groupBy(orders.status)
    .orderBy(orders.status)

  const paidCount = Number(agg?.paidCount ?? 0)
  const reroutedCount = Number(agg?.reroutedCount ?? 0)
  return {
    gmv: Number(agg?.gmv ?? 0),
    commission: Number(agg?.commission ?? 0),
    aov: Number(agg?.aov ?? 0),
    rejectionRate: paidCount ? Math.round((reroutedCount / paidCount) * 1000) / 10 : 0,
    paidCount,
    reroutedCount,
    codPendingCount: Number(codPending?.count ?? 0),
    codPendingValue: Number(codPending?.value ?? 0),
    topMisses,
    dailyGmv: dailyGmv.map((row) => ({ ...row, gmv: Number(row.gmv) })),
    statusCounts: statusCounts.map((row) => ({ ...row })),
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
    .select({
      id: riders.id,
      name: riders.name,
      amount: riders.unpaidEarnings,
      cashInHand: riders.cashInHand,
    })
    .from(riders)
    .where(or(gt(riders.unpaidEarnings, 0), gt(riders.cashInHand, 0)))
    .orderBy(riders.name)

  return {
    pharmacies: pharmacyPayouts.map((p) => ({ ...p, amount: Number(p.amount) })),
    riders: riderPayouts,
  }
}

// Recent COD + paid orders for the admin live-orders view.
export async function listLiveOrders(db: Db, limit = 25) {
  return db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      total: orders.total,
      pharmacyName: pharmacies.name,
      placedAt: orders.placedAt,
    })
    .from(orders)
    .innerJoin(pharmacies, eq(orders.pharmacyId, pharmacies.id))
    .where(inArray(orders.paymentStatus, ['cod_pending', ...PAID_STATUSES]))
    .orderBy(desc(orders.placedAt))
    .limit(limit)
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
