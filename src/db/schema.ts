import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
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
  (table) => [
    primaryKey({ columns: [table.pharmacyId, table.medicineId] }),
    check('stock_entries_qty_nonnegative', sql`${table.qty} >= 0`),
    check('stock_entries_price_nonnegative', sql`${table.price} >= 0`),
    index('stock_entries_expiry_idx').on(table.expiry),
  ],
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

export const verifications = pgTable('verifications', {
  id: text('id').primaryKey(),
  pharmacy: text('pharmacy').notNull(),
  owner: text('owner').notNull(),
  area: text('area').notNull(),
  licence: text('licence').notNull(),
  submitted: text('submitted').notNull(),
  notes: text('notes').notNull(),
  status: text('status').notNull().default('pending'),
})

export const prescriptions = pgTable(
  'prescriptions',
  {
    id: text('id').primaryKey(),
    fileName: text('file_name').notNull(),
    url: text('url').notNull(),
    status: text('status').notNull().default('pending'),
    notes: text('notes'),
    alternatives: text('alternatives'),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    customerEmail: text('customer_email'),
    assignedPharmacyId: text('assigned_pharmacy_id').references(() => pharmacies.id),
    reviewedBy: text('reviewed_by'),
    reviewedAt: timestamp('reviewed_at', { mode: 'date' }),
    rejectionReason: text('rejection_reason'),
    uploadedAt: timestamp('uploaded_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('prescriptions_customer_email_idx').on(table.customerEmail),
    index('prescriptions_status_idx').on(table.status),
    index('prescriptions_assigned_pharmacy_idx').on(table.assignedPharmacyId),
  ],
)

export const flags = pgTable('flags', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  detail: text('detail').notNull(),
  age: text('age').notNull(),
  resolved: boolean('resolved').notNull().default(false),
})

export const customers = pgTable('customers', {
  email: text('email').primaryKey(),
  name: text('name'),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
})

export const staff = pgTable('staff', {
  email: text('email').primaryKey(),
  role: text('role').notNull(),
  pharmacyId: text('pharmacy_id'),
  riderId: text('rider_id'),
  pushToken: text('push_token'),
  pushPlatform: text('push_platform'),
})

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    trackToken: text('track_token').notNull().unique(),
    pharmacyId: text('pharmacy_id')
      .notNull()
      .references(() => pharmacies.id),
    area: text('area').notNull(),
    payment: text('payment').notNull(),
    status: integer('status').notNull().default(0),
    subtotal: integer('subtotal').notNull(),
    fee: integer('fee').notNull(),
    total: integer('total').notNull(),
    customerEmail: text('customer_email'),
    riderId: text('rider_id'),
    rerouted: boolean('rerouted').notNull().default(false),
    placedAt: timestamp('placed_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('orders_customer_email_placed_at_idx').on(table.customerEmail, table.placedAt),
    index('orders_status_idx').on(table.status),
    index('orders_pharmacy_id_idx').on(table.pharmacyId),
  ],
)

export const orderLines = pgTable(
  'order_lines',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    medicineId: text('medicine_id')
      .notNull()
      .references(() => medicines.id),
    qty: integer('qty').notNull(),
    price: integer('price').notNull(),
  },
  (table) => [
    uniqueIndex('order_lines_order_medicine_idx').on(table.orderId, table.medicineId),
    check('order_lines_qty_positive', sql`${table.qty} > 0`),
  ],
)

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: serial('id').primaryKey(),
    callerScope: text('caller_scope').notNull(),
    key: text('key').notNull(),
    requestHash: text('request_hash').notNull(),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { mode: 'date' }).notNull(),
  },
  (table) => [
    uniqueIndex('idempotency_keys_caller_scope_key_idx').on(table.callerScope, table.key),
    index('idempotency_keys_expires_at_idx').on(table.expiresAt),
  ],
)

// Demo-mode private document store: Vercel has no writable disk and no Blob token.
export const prescriptionDocuments = pgTable('prescription_documents', {
  id: text('id')
    .primaryKey()
    .references(() => prescriptions.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  contentType: text('content_type').notNull(),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
})

export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    actorEmail: text('actor_email'),
    actorRole: text('actor_role'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('audit_log_created_at_idx').on(table.createdAt)],
)

export const schema = {
  medicines,
  pharmacies,
  stockEntries,
  orders,
  orderLines,
  idempotencyKeys,
  users,
  accounts,
  sessions,
  verificationTokens,
  staff,
  customers,
  verifications,
  flags,
  prescriptions,
  prescriptionDocuments,
  auditLog,
}
