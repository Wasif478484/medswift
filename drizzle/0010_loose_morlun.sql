CREATE TABLE "prescription_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"content" text NOT NULL,
	"content_type" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prescription_documents" ADD CONSTRAINT "prescription_documents_id_prescriptions_id_fk" FOREIGN KEY ("id") REFERENCES "public"."prescriptions"("id") ON DELETE cascade ON UPDATE no action;