CREATE TABLE "customer_addresses" (
	"id" text PRIMARY KEY NOT NULL,
	"customer_email" text NOT NULL,
	"label" text NOT NULL,
	"recipient_name" text NOT NULL,
	"phone" text NOT NULL,
	"address_line" text NOT NULL,
	"area" text NOT NULL,
	"lat" real,
	"lng" real,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"pharmacy_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"delta" integer NOT NULL,
	"reason" text NOT NULL,
	"actor_email" text,
	"order_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"recipient_email" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"entity_id" text,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_webhook_events" (
	"event_id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"order_id" integer,
	"processed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promo_codes" (
	"code" text PRIMARY KEY NOT NULL,
	"discount_type" text NOT NULL,
	"discount_value" integer NOT NULL,
	"max_discount" integer,
	"min_order" integer,
	"active" boolean DEFAULT true NOT NULL,
	"expires_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "quality_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer,
	"customer_email" text,
	"pharmacy_id" text,
	"reason" text NOT NULL,
	"notes" text,
	"photo_url" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rider_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"applicant_email" text NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"vehicle_type" text NOT NULL,
	"vehicle_number" text NOT NULL,
	"cnic_number" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"notes" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "riders" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"vehicle_type" text,
	"vehicle_number" text,
	"online" boolean DEFAULT false NOT NULL,
	"current_lat" real,
	"current_lng" real,
	"last_location_at" timestamp,
	"unpaid_earnings" integer DEFAULT 0 NOT NULL,
	"total_earnings" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "riders_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "search_misses" (
	"id" serial PRIMARY KEY NOT NULL,
	"query" text NOT NULL,
	"area" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "medicines" ADD COLUMN "manufacturer" text;--> statement-breakpoint
ALTER TABLE "medicines" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "medicines" ADD COLUMN "storage_instructions" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_address" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "customer_lat" real;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "customer_lng" real;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_otp" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_status" text DEFAULT 'pending_payment' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_tracker" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_ref" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "paid_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "reservation_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "commission_amount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_payout" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "discount_amount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "promo_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payout_settled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "batch_number" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "packing_photo_url" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "rider_seal_confirmed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancellation_reason" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cancelled_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "accepted_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "ready_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "picked_up_at" timestamp;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivered_at" timestamp;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "lat" real;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "lng" real;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "delivery_radius_km" real;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "license_number" text;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "license_expiry" text;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "commission_rate" real DEFAULT 0.1 NOT NULL;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "quality_strikes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pharmacies" ADD COLUMN "suspended" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "recommended_items" jsonb;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "expiry_date" timestamp;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD COLUMN "reorder_level" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "verifications" ADD COLUMN "applicant_email" text;--> statement-breakpoint
ALTER TABLE "verifications" ADD COLUMN "document_url" text;--> statement-breakpoint
ALTER TABLE "verifications" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "verifications" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_pharmacy_id_pharmacies_id_fk" FOREIGN KEY ("pharmacy_id") REFERENCES "public"."pharmacies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_medicine_id_medicines_id_fk" FOREIGN KEY ("medicine_id") REFERENCES "public"."medicines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_webhook_events" ADD CONSTRAINT "payment_webhook_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quality_reports" ADD CONSTRAINT "quality_reports_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quality_reports" ADD CONSTRAINT "quality_reports_pharmacy_id_pharmacies_id_fk" FOREIGN KEY ("pharmacy_id") REFERENCES "public"."pharmacies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customer_addresses_email_idx" ON "customer_addresses" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "inventory_movements_pharmacy_idx" ON "inventory_movements" USING btree ("pharmacy_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_recipient_idx" ON "notifications" USING btree ("recipient_email","created_at");--> statement-breakpoint
CREATE INDEX "quality_reports_status_idx" ON "quality_reports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "rider_applications_email_idx" ON "rider_applications" USING btree ("applicant_email");