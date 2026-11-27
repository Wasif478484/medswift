import { MEDICINES, PHARMACIES } from '../data'
import { medicines, pharmacies, schema, staff, stockEntries } from './schema'
import type { PgliteDatabase } from 'drizzle-orm/pglite'

type Db = PgliteDatabase<typeof schema>

export async function seed(db: Db) {
  await db
    .insert(medicines)
    .values(
      MEDICINES.map((m) => ({
        id: m.id,
        name: m.name,
        brand: m.brand,
        salt: m.salt,
        strength: m.strength,
        form: m.form,
        pack: m.pack,
        category: m.category,
        rx: m.rx,
        tone: m.tone,
      })),
    )
    .onConflictDoNothing()

  await db
    .insert(pharmacies)
    .values(
      PHARMACIES.map((p) => ({
        id: p.id,
        name: p.name,
        monogram: p.monogram,
        area: p.area,
        address: p.address,
        rating: p.rating,
        reviews: p.reviews,
        open: p.open,
        hours: p.hours,
        verified: p.verified,
        distances: p.distances,
      })),
    )
    .onConflictDoNothing()

  await db
    .insert(staff)
    .values([
      { email: 'pharmacy@medswift.local', role: 'pharmacy', pharmacyId: 'amin' },
      { email: 'rider@medswift.local', role: 'rider', riderId: 'rider-1' },
      { email: 'admin@medswift.local', role: 'admin' },
    ])
    .onConflictDoNothing()

  await db
    .insert(stockEntries)
    .values(
      PHARMACIES.flatMap((p) =>
        Object.entries(p.stock).map(([medicineId, entry]) => ({
          pharmacyId: p.id,
          medicineId,
          price: entry.price,
          qty: entry.qty,
          expiry: entry.expiry,
        })),
      ),
    )
    .onConflictDoNothing()
}
