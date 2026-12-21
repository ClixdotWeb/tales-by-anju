ALTER TABLE "orders" ADD COLUMN "review_requested_at" timestamp with time zone;--> statement-breakpoint
-- Orders delivered before this feature existed don't get a review request all at once on deploy.
UPDATE "orders" SET "review_requested_at" = now() WHERE "status" = 'Delivered';
