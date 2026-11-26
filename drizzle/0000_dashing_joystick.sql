CREATE TABLE "medicines" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"brand" text NOT NULL,
	"salt" text NOT NULL,
	"strength" text NOT NULL,
	"form" text NOT NULL,
	"pack" text NOT NULL,
	"category" text NOT NULL,
	"rx" boolean NOT NULL,
	"tone" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pharmacies" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"monogram" text NOT NULL,
	"area" text NOT NULL,
	"address" text NOT NULL,
	"rating" real NOT NULL,
	"reviews" integer NOT NULL,
	"open" boolean NOT NULL,
	"hours" text NOT NULL,
	"verified" boolean NOT NULL,
	"distances" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_entries" (
	"pharmacy_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"price" integer NOT NULL,
	"qty" integer NOT NULL,
	"expiry" text NOT NULL,
	CONSTRAINT "stock_entries_pharmacy_id_medicine_id_pk" PRIMARY KEY("pharmacy_id","medicine_id")
);
--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_pharmacy_id_pharmacies_id_fk" FOREIGN KEY ("pharmacy_id") REFERENCES "public"."pharmacies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_entries" ADD CONSTRAINT "stock_entries_medicine_id_medicines_id_fk" FOREIGN KEY ("medicine_id") REFERENCES "public"."medicines"("id") ON DELETE no action ON UPDATE no action;