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
  manufacturer: text('manufacturer'),
  description: text('description'),
  storageInstructions: text('storage_instructions'),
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
  // Real coordinates are optional: never invent a location for a pharmacy.
  lat: real('lat'),
  lng: real('lng'),
  deliveryRadiusKm: real('delivery_radius_km'),
  phone: text('phone'),
  licenseNumber: text('license_number'),
  licenseExpiry: text('license_expiry'),
  commissionRate: real('commission_rate').notNull().default(0.1),
  qualityStrikes: integer('quality_strikes').notNull().default(0),
  suspended: boolean('suspended').notNull().default(false),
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
    expiryDate: timestamp('expiry_date', { mode: 'date' }),
    reorderLevel: integer('reorder_level').notNull().default(10),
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
  applicantEmail: text('applicant_email'),
  documentUrl: text('document_url'),
  // Needed to provision the pharmacy on approval; the original table had nowhere to keep them.
  address: text('address'),
  phone: text('phone'),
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
    recommendedItems: jsonb('recommended_items').$type<{ medicineId: string; qty: number }[]>(),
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
    deliveryAddress: jsonb('delivery_address').$type<Record<string, unknown>>(),
    customerLat: real('customer_lat'),
    customerLng: real('customer_lng'),
    deliveryOtp: text('delivery_otp'),
    paymentStatus: text('payment_status').notNull().default('pending_payment'),
    codCollected: boolean('cod_collected').notNull().default(false),
    codCollectedAt: timestamp('cod_collected_at', { mode: 'date' }),
    paymentTracker: text('payment_tracker'),
    paymentRef: text('payment_ref'),
    paidAt: timestamp('paid_at', { mode: 'date' }),
    reservationExpiresAt: timestamp('reservation_expires_at', { mode: 'date' }),
    commissionAmount: integer('commission_amount').notNull().default(0),
    deliveryPayout: integer('delivery_payout').notNull().default(0),
    discountAmount: integer('discount_amount').notNull().default(0),
    promoCode: text('promo_code'),
    payoutSettled: boolean('payout_settled').notNull().default(false),
    batchNumber: text('batch_number'),
    packingPhotoUrl: text('packing_photo_url'),
    riderSealConfirmed: boolean('rider_seal_confirmed').notNull().default(false),
    cancellationReason: text('cancellation_reason'),
    cancelledAt: timestamp('cancelled_at', { mode: 'date' }),
    acceptedAt: timestamp('accepted_at', { mode: 'date' }),
    readyAt: timestamp('ready_at', { mode: 'date' }),
    pickedUpAt: timestamp('picked_up_at', { mode: 'date' }),
    deliveredAt: timestamp('delivered_at', { mode: 'date' }),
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

export const customerAddresses = pgTable(
  'customer_addresses',
  {
    id: text('id').primaryKey(),
    customerEmail: text('customer_email').notNull(),
    label: text('label').notNull(),
    recipientName: text('recipient_name').notNull(),
    phone: text('phone').notNull(),
    addressLine: text('address_line').notNull(),
    area: text('area').notNull(),
    lat: real('lat'),
    lng: real('lng'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('customer_addresses_email_idx').on(table.customerEmail)],
)

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: serial('id').primaryKey(),
    pharmacyId: text('pharmacy_id').notNull().references(() => pharmacies.id),
    medicineId: text('medicine_id').notNull().references(() => medicines.id),
    delta: integer('delta').notNull(),
    reason: text('reason').notNull(),
    actorEmail: text('actor_email'),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('inventory_movements_pharmacy_idx').on(table.pharmacyId, table.createdAt)],
)

export const paymentWebhookEvents = pgTable('payment_webhook_events', {
  eventId: text('event_id').primaryKey(),
  provider: text('provider').notNull(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  processedAt: timestamp('processed_at', { mode: 'date' }).notNull().defaultNow(),
})

export const riders = pgTable('riders', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  phone: text('phone'),
  vehicleType: text('vehicle_type'),
  vehicleNumber: text('vehicle_number'),
  online: boolean('online').notNull().default(false),
  currentLat: real('current_lat'),
  currentLng: real('current_lng'),
  lastLocationAt: timestamp('last_location_at', { mode: 'date' }),
  unpaidEarnings: integer('unpaid_earnings').notNull().default(0),
  totalEarnings: integer('total_earnings').notNull().default(0),
  cashInHand: integer('cash_in_hand').notNull().default(0),
})

export const riderApplications = pgTable(
  'rider_applications',
  {
    id: text('id').primaryKey(),
    applicantEmail: text('applicant_email').notNull(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    vehicleType: text('vehicle_type').notNull(),
    vehicleNumber: text('vehicle_number').notNull(),
    cnicNumber: text('cnic_number').notNull(),
    status: text('status').notNull().default('pending'),
    notes: text('notes'),
    reviewedBy: text('reviewed_by'),
    reviewedAt: timestamp('reviewed_at', { mode: 'date' }),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('rider_applications_email_idx').on(table.applicantEmail)],
)

export const promoCodes = pgTable('promo_codes', {
  code: text('code').primaryKey(),
  discountType: text('discount_type').notNull(),
  discountValue: integer('discount_value').notNull(),
  maxDiscount: integer('max_discount'),
  minOrder: integer('min_order'),
  active: boolean('active').notNull().default(true),
  expiresAt: timestamp('expires_at', { mode: 'date' }),
})

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    recipientEmail: text('recipient_email').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    entityId: text('entity_id'),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('notifications_recipient_idx').on(table.recipientEmail, table.createdAt)],
)

export const searchMisses = pgTable('search_misses', {
  id: serial('id').primaryKey(),
  query: text('query').notNull(),
  area: text('area'),
  createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
})

export const qualityReports = pgTable(
  'quality_reports',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    customerEmail: text('customer_email'),
    pharmacyId: text('pharmacy_id').references(() => pharmacies.id),
    reason: text('reason').notNull(),
    notes: text('notes'),
    photoUrl: text('photo_url'),
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at', { mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [index('quality_reports_status_idx').on(table.status)],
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
  customerAddresses,
  inventoryMovements,
  paymentWebhookEvents,
  riders,
  riderApplications,
  promoCodes,
  notifications,
  searchMisses,
  qualityReports,
}
