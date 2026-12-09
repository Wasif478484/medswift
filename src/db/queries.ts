import { and, asc, eq, gt, ilike, isNull, or } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import { AREAS, CATEGORIES, etaFor, sortOffers } from '../data'
import type { AreaId, Category, Form, Medicine, Offer, Pharmacy, SortMode } from '../data'
import { haversineKm, isValidCoords } from '../pricing'
import type { Coords } from '../pricing'
import { medicines, pharmacies, searchMisses, stockEntries } from './schema'
import type { Db } from './types'

export const OFFER_SORTS = ['best', 'cheapest', 'fastest', 'nearest'] as const
export const OFFER_LIMIT_MAX = 100
export const OFFER_OFFSET_MAX = 10_000

export interface GetOffersParams {
  query?: string
  area: AreaId
  category?: Category | null
  pharmacyId?: string | null
  sort?: SortMode
  limit?: number
  offset?: number
  logMiss?: boolean
  customerLat?: number | null
  customerLng?: number | null
}

export interface MedicineSuggestion {
  id: string
  name: string
  brand: string
  strength: string
  form: Form
}

export interface MedicineDetail {
  medicine: Medicine & {
    manufacturer: string | null
    description: string | null
    storageInstructions: string | null
  }
  offers: Offer[]
}

// User input is literal; % and _ are LIKE operators and \ is their escape in Postgres.
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

const boundedInt = (value: number | undefined, fallback: number, min: number, max: number) =>
  value === undefined || !Number.isFinite(value)
    ? fallback
    : Math.min(Math.max(Math.trunc(value), min), max)

function mapOfferRow(
  row: {
    medicines: typeof medicines.$inferSelect
    pharmacies: typeof pharmacies.$inferSelect
    stock_entries: typeof stockEntries.$inferSelect
  },
  area: AreaId,
  customer: Coords | null = null,
): Offer {
  const medicine: Medicine = {
    id: row.medicines.id,
    name: row.medicines.name,
    brand: row.medicines.brand,
    salt: row.medicines.salt,
    strength: row.medicines.strength,
    form: row.medicines.form as Medicine['form'],
    pack: row.medicines.pack,
    category: row.medicines.category as Category,
    rx: row.medicines.rx,
    tone: row.medicines.tone as Medicine['tone'],
  }
  const pharmacy: Pharmacy = {
    id: row.pharmacies.id,
    name: row.pharmacies.name,
    monogram: row.pharmacies.monogram,
    area: row.pharmacies.area,
    address: row.pharmacies.address,
    rating: row.pharmacies.rating,
    reviews: row.pharmacies.reviews,
    open: row.pharmacies.open,
    hours: row.pharmacies.hours,
    verified: row.pharmacies.verified,
    distances: row.pharmacies.distances,
    stock: {},
  }
  // Real coordinates win when both endpoints exist; area estimates are the fallback.
  const pharmacyCoords =
    row.pharmacies.lat != null && row.pharmacies.lng != null
      ? { lat: row.pharmacies.lat, lng: row.pharmacies.lng }
      : null
  const distanceKm =
    customer && pharmacyCoords
      ? haversineKm(pharmacyCoords, customer)
      : (pharmacy.distances[area] ?? 0)
  return {
    medicine,
    pharmacy,
    price: row.stock_entries.price,
    qty: row.stock_entries.qty,
    expiry: row.stock_entries.expiry,
    distanceKm,
    etaMin: etaFor(distanceKm),
  }
}

export async function getOffers(db: Db, params: GetOffersParams): Promise<Offer[]> {
  const rawQuery = (params.query ?? '').trim()
  const q = rawQuery.toLowerCase()
  const pattern = `%${escapeLike(q)}%`
  const area = AREAS.find((item) => item.id === params.area)?.id ?? 'gulshan'
  const category = CATEGORIES.find((item) => item.name === params.category)?.name
  const pharmacyId = params.pharmacyId?.trim() || undefined
  const sort = OFFER_SORTS.find((item) => item === params.sort) ?? 'best'
  const limit = boundedInt(params.limit, 50, 1, OFFER_LIMIT_MAX)
  const offset = boundedInt(params.offset, 0, 0, OFFER_OFFSET_MAX)

  const conditions: SQL[] = [
    eq(pharmacies.open, true),
    eq(pharmacies.verified, true),
    eq(pharmacies.suspended, false),
    gt(stockEntries.qty, 0),
    or(isNull(stockEntries.expiryDate), gt(stockEntries.expiryDate, new Date()))!,
  ]

  if (q) {
    conditions.push(
      or(
        ilike(medicines.name, pattern),
        ilike(medicines.brand, pattern),
        ilike(medicines.salt, pattern),
        ilike(medicines.category, pattern),
      )!,
    )
  }
  if (category) conditions.push(eq(medicines.category, category))
  if (pharmacyId) conditions.push(eq(pharmacies.id, pharmacyId))

  const rows = await db
    .select()
    .from(stockEntries)
    .innerJoin(medicines, eq(stockEntries.medicineId, medicines.id))
    .innerJoin(pharmacies, eq(stockEntries.pharmacyId, pharmacies.id))
    .where(and(...conditions))

  if (q && rows.length === 0 && offset === 0 && params.logMiss !== false) {
    try {
      await db.insert(searchMisses).values({ query: rawQuery, area })
    } catch {
      // Never fail a search response if miss telemetry cannot be recorded.
    }
  }

  const customer =
    isValidCoords({ lat: params.customerLat, lng: params.customerLng })
      ? ({ lat: params.customerLat, lng: params.customerLng } as Coords)
      : null
  const offers = rows.map((row) => mapOfferRow(row, area, customer))

  // Pre-sort by identity so equal primary keys keep a stable order across calls.
  const tied = offers.sort(
    (a, b) =>
      a.medicine.id.localeCompare(b.medicine.id) ||
      a.pharmacy.id.localeCompare(b.pharmacy.id) ||
      a.price - b.price,
  )
  return sortOffers(tied, sort).slice(offset, offset + limit)
}

export async function getMedicineDetail(
  db: Db,
  id: string,
  area: AreaId = 'gulshan',
): Promise<MedicineDetail | null> {
  const med = await db
    .select()
    .from(medicines)
    .where(eq(medicines.id, id))
    .then((rows) => rows[0])

  if (!med) return null

  const normalizedArea = AREAS.find((item) => item.id === area)?.id ?? 'gulshan'
  const rows = await db
    .select()
    .from(stockEntries)
    .innerJoin(medicines, eq(stockEntries.medicineId, medicines.id))
    .innerJoin(pharmacies, eq(stockEntries.pharmacyId, pharmacies.id))
    .where(
      and(
        eq(medicines.id, id),
        eq(pharmacies.open, true),
        eq(pharmacies.verified, true),
        eq(pharmacies.suspended, false),
        gt(stockEntries.qty, 0),
        or(isNull(stockEntries.expiryDate), gt(stockEntries.expiryDate, new Date()))!,
      ),
    )

  const offers = sortOffers(
    rows.map((row) => mapOfferRow(row, normalizedArea)),
    'best',
  )

  return {
    medicine: {
      id: med.id,
      name: med.name,
      brand: med.brand,
      salt: med.salt,
      strength: med.strength,
      form: med.form as Form,
      pack: med.pack,
      category: med.category as Category,
      rx: med.rx,
      tone: med.tone as Medicine['tone'],
      manufacturer: med.manufacturer,
      description: med.description,
      storageInstructions: med.storageInstructions,
    },
    offers,
  }
}

export async function suggestMedicines(
  db: Db,
  query: string,
): Promise<MedicineSuggestion[]> {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []

  const rows = await db
    .select({
      id: medicines.id,
      name: medicines.name,
      brand: medicines.brand,
      strength: medicines.strength,
      form: medicines.form,
    })
    .from(medicines)
    .where(ilike(medicines.name, `%${escapeLike(q)}%`))
    .orderBy(asc(medicines.name))
    .limit(8)

  return rows.map((row) => ({ ...row, form: row.form as Form }))
}
