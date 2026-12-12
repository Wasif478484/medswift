UPDATE "pharmacies"
SET "lat" = 24.922,
    "lng" = 67.1075,
    "distances" = jsonb_build_object('gulshan', 1.1, 'dha', 14, 'clifton', 14.4)
WHERE "id" = 'amin';--> statement-breakpoint
UPDATE "pharmacies"
SET "lat" = 24.915,
    "lng" = 67.082,
    "distances" = jsonb_build_object('gulshan', 1.6, 'dha', 12.6, 'clifton', 12.4)
WHERE "id" = 'sehat';--> statement-breakpoint
UPDATE "pharmacies"
SET "lat" = 24.802,
    "lng" = 67.0618,
    "distances" = jsonb_build_object('gulshan', 13.5, 'dha', 0.2, 'clifton', 3.5)
WHERE "id" = 'dawa';--> statement-breakpoint
UPDATE "pharmacies"
SET "lat" = 24.8135,
    "lng" = 67.0305,
    "distances" = jsonb_build_object('gulshan', 14.1, 'dha', 3.5, 'clifton', 0.1)
WHERE "id" = 'care';--> statement-breakpoint
UPDATE "pharmacies"
SET "lat" = 24.9268,
    "lng" = 67.119,
    "distances" = jsonb_build_object('gulshan', 2.3, 'dha', 15, 'clifton', 15.5)
WHERE "id" = 'medplus';