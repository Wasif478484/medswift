ALTER TABLE "prescriptions" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "alternatives" text;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "order_id" integer;--> statement-breakpoint
ALTER TABLE "prescriptions" ADD COLUMN "customer_email" text;