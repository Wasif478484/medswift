import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'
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

export const users = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('emailVerified', { mode: 'date' }),
  image: text('image'),
})

export const accounts = pgTable(
  'account',
  {
    userId: text('userId')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('providerAccountId').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
  ],
)

export const sessions = pgTable('session', {
  sessionToken: text('sessionToken').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
})

export const verificationTokens = pgTable(
  'verificationToken',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { mode: 'date' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.identifier, table.token] }),
  ],
)

export const staff = pgTable('staff', {
  email: text('email').primaryKey(),
  role: text('role').notNull(),
  pharmacyId: text('pharmacy_id'),
  riderId: text('rider_id'),
})

export const schema = {
  medicines,
  pharmacies,
  stockEntries,
  users,
  accounts,
  sessions,
  verificationTokens,
  staff,
}
