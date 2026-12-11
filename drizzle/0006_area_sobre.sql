CREATE TABLE "about_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"placement" text DEFAULT 'card' NOT NULL,
	"display_name" text,
	"tagline" text,
	"avatar_url" text,
	"avatar_shape" text DEFAULT 'round' NOT NULL,
	"bio" text,
	"primary_button_label" text,
	"primary_button_url" text,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"works" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "about_settings_single_row" CHECK ("about_settings"."id" = 1),
	CONSTRAINT "about_settings_placement" CHECK ("about_settings"."placement" in ('card', 'strip')),
	CONSTRAINT "about_settings_avatar_shape" CHECK ("about_settings"."avatar_shape" in ('round', 'square'))
);
