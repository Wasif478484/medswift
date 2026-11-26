import { integer, jsonb, pgTable, primaryKey, real, text, boolean } from 'drizzle-orm/pg-core'
import type { AreaId } from '../data'

export const medicines = pgTable('medicines', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  brand: text('brand').notNull(),
  salt: text('salt').notNull(),
  strength: text('strength').notNull(),
  form: text('form').notNull(),
  pack: text('pack').notNull(),
  category: text('category').notNull(),
  rx: boolean('rx').notNull(),
  tone: text('tone').notNull(),
})

export const pharmacies = pgTable('pharmacies', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  monogram: text('monogram').notNull(),
  area: text('area').notNull(),
  address: text('address').notNull(),
  rating: real('rating').notNull(),
  reviews: integer('reviews').notNull(),
  open: boolean('open').notNull(),
  hours: text('hours').notNull(),
  verified: boolean('verified').notNull(),
  distances: jsonb('distances').$type<Record<AreaId, number>>().notNull(),
})

export const stockEntries = pgTable(
  'stock_entries',
  {
    pharmacyId: text('pharmacy_id')
      .notNull()
      .references(() => pharmacies.id),
    medicineId: text('medicine_id')
      .notNull()
      .references(() => medicines.id),
    price: integer('price').notNull(),
    qty: integer('qty').notNull(),
    expiry: text('expiry').notNull(),
  },
  (table) => [primaryKey({ columns: [table.pharmacyId, table.medicineId] })],
)

export const schema = { medicines, pharmacies, stockEntries }
