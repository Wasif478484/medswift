import { eq } from 'drizzle-orm'
import { customers, orders } from './schema'
import type { Db } from './types'

export async function ensureCustomer(db: Db, email: string, name?: string | null) {
  await db
    .insert(customers)
    .values({ email, name: name ?? null })
    .onConflictDoNothing()
  return db.select().from(customers).where(eq(customers.email, email)).then((r) => r[0])
}

export async function listCustomerOrderIds(db: Db, email: string): Promise<number[]> {
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.customerEmail, email))
  return rows.map((r) => r.id)
}
