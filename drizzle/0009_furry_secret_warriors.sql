CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"actor_email" text,
	"actor_role" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "track_token" text;--> statement-breakpoint
UPDATE "orders" SET "track_token" = md5(id::text || clock_timestamp()::text) WHERE "track_token" IS NULL;--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "track_token" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "rider_id" text;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "assigned_pharmacy_id" text;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "reviewed_by" text;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "reviewed_at" timestamp;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "rejection_reason" text;--> statement-breakpoint
CREATE INDEX "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_assigned_pharmacy_id_pharmacies_id_fk" FOREIGN KEY ("assigned_pharmacy_id") REFERENCES "public"."pharmacies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "order_lines_order_medicine_idx" ON "order_lines" USING btree ("order_id","medicine_id");--> statement-breakpoint
CREATE INDEX "orders_customer_email_placed_at_idx" ON "orders" USING btree ("customer_email","placed_at");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_pharmacy_id_idx" ON "orders" USING btree ("pharmacy_id");--> statement-breakpoint
CREATE INDEX "prescriptions_customer_email_idx" ON "prescriptions" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "prescriptions_status_idx" ON "prescriptions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "prescriptions_assigned_pharmacy_idx" ON "prescriptions" USING btree ("assigned_pharmacy_id");--> statement-breakpoint
CREATE INDEX "stock_entries_expiry_idx" ON "stock_entries" USING btree ("expiry");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_track_token_unique" UNIQUE("track_token");--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_qty_positive" CHECK ("order_lines"."qty" > 0);--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_qty_nonnegative" CHECK ("stock_entries"."qty" >= 0);--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_price_nonnegative" CHECK ("stock_entries"."price" >= 0);