CREATE TABLE "flags" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"age" text NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"pharmacy" text NOT NULL,
	"owner" text NOT NULL,
	"area" text NOT NULL,
	"licence" text NOT NULL,
	"submitted" text NOT NULL,
	"notes" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL
);
