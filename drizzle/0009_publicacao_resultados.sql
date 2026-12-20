ALTER TABLE "editions" ADD COLUMN "hide_results" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "editions" ADD COLUMN "results_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_results_at_hidden" CHECK ("editions"."results_at" is null or "editions"."hide_results");--> statement-breakpoint
ALTER TABLE "editions" ADD CONSTRAINT "editions_results_order" CHECK ("editions"."results_at" is null or "editions"."closes_at" is null or "editions"."results_at" >= "editions"."closes_at");