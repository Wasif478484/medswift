import { eq } from 'drizzle-orm'

import type { Role } from '../auth-guards'
import { orders } from './schema'
import type { Db } from './types'

export interface OrderIdentity {
  email: string | null
  role: Role | null
  pharmacyId?: string | null
  riderId?: string | null
}

export interface OrderRecord {
  id: number
  pharmacyId: string
  customerEmail: string | null
  trackToken: string
  status: number
  riderId: string | null
}

export async function getOrderRecord(db: Db, id: number | string): Promise<OrderRecord | null> {
  const orderId = typeof id === 'string' ? Number(id.replace(/^MS-/, '')) : id
  if (!Number.isInteger(orderId)) return null
  const rows = await db.select().from(orders).where(eq(orders.id, orderId))
  const row = rows[0]
  if (!row) return null
  return {
    id: row.id,
    pharmacyId: row.pharmacyId,
    customerEmail: row.customerEmail,
    trackToken: row.trackToken,
    status: row.status,
    riderId: row.riderId,
  }
}

export function canReadOrder(order: OrderRecord, identity: OrderIdentity, token?: string | null): boolean {
  if (token && order.trackToken === token) return true
  if (identity.role === 'admin') return true
  // Staff must still be scoped to the order they actually serve.
  if (identity.role === 'pharmacy') return identity.pharmacyId === order.pharmacyId
  if (identity.role === 'rider') return !order.riderId || order.riderId === identity.riderId
  if (identity.email && order.customerEmail === identity.email) return true
  return false
}

export function canPharmacyActOnOrder(order: OrderRecord, identity: OrderIdentity): boolean {
  if (identity.role === 'admin') return true
  return identity.role === 'pharmacy' && identity.pharmacyId === order.pharmacyId
}

