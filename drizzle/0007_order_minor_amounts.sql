ALTER TABLE "orders" ADD COLUMN "total_minor" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Existing orders: their total (major units, from the order JSON) in minor units.
UPDATE "orders" SET "total_minor" = round(("data"->>'total')::numeric * 100)::integer WHERE "total_minor" = 0;
