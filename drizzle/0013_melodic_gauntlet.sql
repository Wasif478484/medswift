ALTER TABLE "orders" ADD COLUMN "cod_collected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cod_collected_at" timestamp;--> statement-breakpoint
ALTER TABLE "riders" ADD COLUMN "cash_in_hand" integer DEFAULT 0 NOT NULL;