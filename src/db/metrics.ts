import { count, eq, sql } from 'drizzle-orm'
import { flags, orders, pharmacies, prescriptions, staff, verifications } from './schema'
import type { Db } from './types'

export async function getAdminMetrics(db: Db) {
  const [activeOrders] = await db
    .select({ value: count() })
    .from(orders)
    .where(sql`${orders.status} < 5`)
  const [reRouted] = await db
    .select({ value: count() })
    .from(orders)
    .where(eq(orders.rerouted, true))
  const [pendingRx] = await db
    .select({ value: count() })
    .from(prescriptions)
    .where(eq(prescriptions.status, 'pending'))
  const [activePharmacies] = await db
    .select({ value: count() })
    .from(pharmacies)
    .where(eq(pharmacies.open, true))
  const [staffCount] = await db.select({ value: count() }).from(staff)
  const [pendingVerifications] = await db
    .select({ value: count() })
    .from(verifications)
    .where(eq(verifications.status, 'pending'))
  const [openFlags] = await db.select({ value: count() }).from(flags).where(eq(flags.resolved, false))
  return {
    activeOrders: activeOrders.value,
    reRouted: reRouted.value,
    pendingRx: pendingRx.value,
    activePharmacies: activePharmacies.value,
    staff: staffCount.value,
    pendingVerifications: pendingVerifications.value,
    openFlags: openFlags.value,
  }
}
