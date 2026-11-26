import { and, eq, ilike, or } from 'drizzle-orm'
import { etaFor, sortOffers } from '../data'
import type { AreaId, Category, Medicine, Offer, Pharmacy, SortMode } from '../data'
import { medicines, pharmacies, stockEntries } from './schema'
import type { Db } from './types'

export interface GetOffersParams {
  query?: string
  area: AreaId
  category?: Category | null
  sort?: SortMode
}

export async function getOffers(db: Db, params: GetOffersParams): Promise<Offer[]> {
  const q = (params.query ?? '').trim().toLowerCase()
  const pattern = `%${q}%`
  const conditions = []

  if (q) {
    conditions.push(
      or(
        ilike(medicines.name, pattern),
        ilike(medicines.brand, pattern),
        ilike(medicines.salt, pattern),
        ilike(medicines.category, pattern),
      ),
    )
  }
  if (params.category) conditions.push(eq(medicines.category, params.category))

  const rows = await db
    .select()
    .from(stockEntries)
    .innerJoin(medicines, eq(stockEntries.medicineId, medicines.id))
    .innerJoin(pharmacies, eq(stockEntries.pharmacyId, pharmacies.id))
    .where(conditions.length ? and(...conditions) : undefined)

  const offers = rows.map((row) => {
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
    const distanceKm = pharmacy.distances[params.area]
    return {
      medicine,
      pharmacy,
      price: row.stock_entries.price,
      qty: row.stock_entries.qty,
      expiry: row.stock_entries.expiry,
      distanceKm,
      etaMin: etaFor(distanceKm),
    }
  })

  return sortOffers(offers, params.sort ?? 'best')
}
