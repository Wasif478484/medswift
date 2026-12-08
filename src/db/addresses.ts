import { randomUUID } from 'node:crypto'
import { and, desc, eq, ne } from 'drizzle-orm'
import { AREAS } from '../data'
import type { AreaId } from '../data'
import { isValidCoords } from '../pricing'
import { customerAddresses } from './schema'
import type { Db } from './types'

export const MAX_ADDRESSES_PER_CUSTOMER = 20

export interface AddressInput {
  label: string
  recipientName: string
  phone: string
  addressLine: string
  area: AreaId
  lat: number | null
  lng: number | null
  isDefault: boolean
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// Shared by the collection and item routes so POST and PATCH validate identically.
export function parseAddressInput(
  body: unknown,
): { ok: true; value: AddressInput } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>
  const label = text(b.label)
  if (!label || label.length > 40) return { ok: false, error: 'label is required (max 40 characters)' }
  const recipientName = text(b.recipientName)
  if (!recipientName || recipientName.length > 80) {
    return { ok: false, error: 'recipientName is required (max 80 characters)' }
  }
  const phone = text(b.phone)
  if (!phone || phone.length > 30) return { ok: false, error: 'phone is required (max 30 characters)' }
  const addressLine = text(b.addressLine)
  if (!addressLine || addressLine.length > 300) {
    return { ok: false, error: 'addressLine is required (max 300 characters)' }
  }
  const area = AREAS.find((item) => item.id === b.area)?.id
  if (!area) return { ok: false, error: 'area must be one of gulshan, dha or clifton' }

  const coord = (value: unknown): number | null | undefined =>
    value === undefined || value === null
      ? null
      : typeof value === 'number' && Number.isFinite(value)
        ? value
        : undefined
  const lat = coord(b.lat)
  const lng = coord(b.lng)
  if (lat === undefined || lng === undefined) return { ok: false, error: 'lat and lng must be numbers' }
  if ((lat === null) !== (lng === null)) return { ok: false, error: 'lat and lng must be sent together' }
  if (lat !== null && lng !== null && !isValidCoords({ lat, lng })) {
    return { ok: false, error: 'invalid coordinates' }
  }

  return {
    ok: true,
    value: { label, recipientName, phone, addressLine, area, lat, lng, isDefault: b.isDefault === true },
  }
}

export async function listAddresses(db: Db, customerEmail: string) {
  return db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.customerEmail, customerEmail))
    .orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.createdAt))
}

export async function getAddress(db: Db, customerEmail: string, id: string) {
  const rows = await db
    .select()
    .from(customerAddresses)
    .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerEmail, customerEmail)))
  return rows[0] ?? null
}

export async function createAddress(db: Db, customerEmail: string, input: AddressInput) {
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: customerAddresses.id })
      .from(customerAddresses)
      .where(eq(customerAddresses.customerEmail, customerEmail))
    // shortcut: count-then-insert can race with a concurrent save, so the cap is soft;
    // upgrade to a locked/unique counter if the limit must be exact.
    if (rows.length >= MAX_ADDRESSES_PER_CUSTOMER) throw new Error('Address limit reached')

    if (input.isDefault) {
      await tx
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(eq(customerAddresses.customerEmail, customerEmail))
    }
    const [row] = await tx
      .insert(customerAddresses)
      .values({ id: randomUUID(), customerEmail, ...input })
      .returning()
    if (!row) throw new Error('Could not save address')
    return row
  })
}

// Returns null for a missing or foreign address so routes answer 404 without leaking ownership.
export async function updateAddress(db: Db, customerEmail: string, id: string, input: AddressInput) {
  return db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: customerAddresses.id })
      .from(customerAddresses)
      .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerEmail, customerEmail)))
    if (!owned[0]) return null

    if (input.isDefault) {
      await tx
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(and(eq(customerAddresses.customerEmail, customerEmail), ne(customerAddresses.id, id)))
    }
    const [row] = await tx
      .update(customerAddresses)
      .set(input)
      .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerEmail, customerEmail)))
      .returning()
    return row ?? null
  })
}

export async function deleteAddress(db: Db, customerEmail: string, id: string) {
  const [row] = await db
    .delete(customerAddresses)
    .where(and(eq(customerAddresses.id, id), eq(customerAddresses.customerEmail, customerEmail)))
    .returning()
  return row ?? null
}
