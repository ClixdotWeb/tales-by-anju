ALTER TABLE "reviews" ADD COLUMN "user_id" integer;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_user_book_idx" ON "reviews" USING btree ("user_id","book_id") WHERE "reviews"."user_id" is not null;--> statement-breakpoint
CREATE INDEX "reviews_book_status_idx" ON "reviews" USING btree ("book_id","status");--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected'));--> statement-breakpoint
-- Reviews written before this change were open to anyone (no login, no purchase check): they stay hidden
-- ("pending", the column default) until the admin approves them, and none is marked as a verified purchase.
UPDATE "reviews" SET "status" = 'pending', "verified" = false;
