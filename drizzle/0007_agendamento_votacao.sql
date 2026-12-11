ALTER TABLE "editions" ADD COLUMN "opens_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "editions" ADD COLUMN "closes_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "editions" ADD COLUMN "countdown_mode" text DEFAULT 'banner' NOT NULL;--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_countdown_mode" CHECK ("editions"."countdown_mode" in ('none', 'banner', 'box'));--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_schedule_order" CHECK ("editions"."opens_at" is null or "editions"."closes_at" is null or "editions"."closes_at" > "editions"."opens_at");