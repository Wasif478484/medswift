'use server'

import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { getDb } from '../../src/db/client'
import { getOrder, pharmacyAction } from '../../src/db/orders'
import { assertRole } from '../../src/auth-guards'
import { logAudit } from '../../src/db/audit'
import { pharmacies, stockEntries } from '../../src/db/schema'

interface ActionOpts {
  rejectionReason?: string | null
  batchNumber?: string | null
  packingPhotoUrl?: string | null
}

export async function runPharmacyAction(
  orderId: number,
  action: 'accept' | 'reject' | 'ready' | 'complete',
  opts: ActionOpts = {},
) {
  const { identity } = await assertRole('pharmacy')
  const pharmacyId = identity?.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  const db = await getDb()
  // Ownership must be checked BEFORE mutating; a reject re-routes the order afterwards.
  const order = await getOrder(db, orderId)
  if (!order) throw new Error('Order not found')
  if (order.pharmacy?.id !== pharmacyId) throw new Error('Forbidden')
  const result = await pharmacyAction(db, orderId, action, opts)
  revalidatePath('/pharmacy')
  revalidatePath('/admin')
  return result
}

export async function setStoreStatus(open: boolean) {
  const { identity } = await assertRole('pharmacy')
  const pharmacyId = identity?.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  await (await getDb()).update(pharmacies).set({ open }).where(eq(pharmacies.id, pharmacyId))
  revalidatePath('/pharmacy')
}

export async function updateStock(medicineId: string, qty: number, price: number) {
  const { identity } = await assertRole('pharmacy')
  const pharmacyId = identity?.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
    throw new Error('Invalid stock values')
  }
  const db = await getDb()
  await db
    .update(stockEntries)
    .set({ qty: Math.floor(qty), price: Math.floor(price) })
    .where(and(eq(stockEntries.pharmacyId, pharmacyId), eq(stockEntries.medicineId, medicineId)))
  revalidatePath('/pharmacy')
}

// Small CSV reader with quoted-field support; async so it can be exported from a use-server module.
export async function parseStockCsv(text: string): Promise<string[][]> {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const source = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch !== '\r') field += ch
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

export async function updatePharmacyProfile(
  name: string,
  address: string,
  phone: string,
  licenseNumber: string,
  licenseExpiry: string,
  hours: string,
  open: boolean,
) {
  const { session, identity } = await assertRole('pharmacy')
  const pharmacyId = identity?.pharmacyId
  if (!pharmacyId) throw new Error('Forbidden')
  const clean = (value: string, max: number) => value.trim().slice(0, max)
  const nameValue = clean(name, 120)
  const addressValue = clean(address, 240)
  const hoursValue = clean(hours, 120)
  if (!nameValue || !addressValue || !hoursValue) throw new Error('Name, address and hours are required')
  const expiry = clean(licenseExpiry, 10)
  if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) throw new Error('Invalid licence expiry')
  if (expiry && Number.isNaN(Date.parse(`${expiry}T00:00:00Z`))) throw new Error('Invalid licence expiry')
  const db = await getDb()
  await db
    .update(pharmacies)
    .set({
      name: nameValue,
      address: addressValue,
      hours: hoursValue,
      phone: clean(phone, 40) || null,
      licenseNumber: clean(licenseNumber, 60) || null,
      licenseExpiry: expiry || null,
      open,
    })
    .where(eq(pharmacies.id, pharmacyId))
  await logAudit(db, {
    actorEmail: session.user.email ?? null,
    actorRole: 'pharmacy',
    action: 'pharmacyProfileUpdated',
    entityType: 'pharmacy',
    entityId: pharmacyId,
  })
  revalidatePath('/pharmacy')
}
