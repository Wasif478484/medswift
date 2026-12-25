import { FLAGGED, MEDICINES, PHARMACIES, VERIFICATIONS } from '../data'
import { flags, medicines, pharmacies, schema, staff, stockEntries, verifications } from './schema'
import type { Db } from './types'

export async function seed(db: Db) {
  // Seeding must never overwrite live catalogue, pharmacy or staff rows.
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
        lat: p.lat ?? null,
        lng: p.lng ?? null,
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
    .insert(verifications)
    .values(
      VERIFICATIONS.map((v) => ({
        id: v.id,
        pharmacy: v.pharmacy,
        owner: v.owner,
        area: v.area,
        licence: v.licence,
        submitted: v.submitted,
        notes: v.notes,
        status: 'pending',
      })),
    )
    .onConflictDoNothing()

  await db
    .insert(flags)
    .values(
      FLAGGED.map((f) => ({
        id: f.id,
        title: f.title,
        detail: f.detail,
        age: f.age,
        resolved: false,
      })),
    )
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
