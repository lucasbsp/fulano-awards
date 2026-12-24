CREATE TABLE "game_links" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "game_links_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"game_id" integer NOT NULL,
	"store" text NOT NULL,
	"url" text NOT NULL,
	"external_id" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_links_store_external_unique" UNIQUE("store","external_id"),
	CONSTRAINT "game_links_game_url_unique" UNIQUE("game_id","url"),
	CONSTRAINT "game_links_store" CHECK ("game_links"."store" in ('steam', 'gog', 'nintendo', 'google_play', 'app_store', 'epic', 'itch', 'playstation', 'xbox', 'other')),
	CONSTRAINT "game_links_url_https" CHECK ("game_links"."url" like 'https://%')
);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "cover_style" text DEFAULT 'wide' NOT NULL;--> statement-breakpoint
ALTER TABLE "game_links" ADD CONSTRAINT "game_links_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_links_game_order_idx" ON "game_links" USING btree ("game_id","sort_order");--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_cover_style" CHECK ("games"."cover_style" in ('wide', 'icon'));
--> statement-breakpoint
INSERT INTO "game_links" ("game_id", "store", "url", "external_id", "sort_order")
SELECT "id", 'steam', 'https://store.steampowered.com/app/' || "steam_app_id" || '/', "steam_app_id"::text, 0
FROM "games"
WHERE "steam_app_id" IS NOT NULL
ON CONFLICT DO NOTHING;
