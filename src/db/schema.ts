import { sql } from "drizzle-orm";
import type { StoredAboutLink, StoredAboutWork } from "../lib/about";
import type { StoreId } from "../lib/stores";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// Auth.js: os nomes das propriedades são os que o DrizzleAdapter exige.

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<"oauth" | "oidc" | "email" | "webauthn">().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// Domínio

/** Identidade visual do site: uma linha só (id = 1). Campo nulo = padrão. */
export const siteSettings = pgTable(
  "site_settings",
  {
    id: integer("id").primaryKey().default(1),
    siteName: text("site_name"),
    primaryColor: text("primary_color"),
    logoUrl: text("logo_url"),
    faviconUrl: text("favicon_url"),
    updatedAt: updatedAt(),
  },
  (t) => [check("site_settings_single_row", sql`${t.id} = 1`)],
);

/** Política de privacidade: uma linha só (id = 1). `body` nulo = texto padrão. */
export const privacySettings = pgTable(
  "privacy_settings",
  {
    id: integer("id").primaryKey().default(1),
    contactEmail: text("contact_email"),
    body: text("body"),
    updatedAt: updatedAt(),
  },
  (t) => [check("privacy_settings_single_row", sql`${t.id} = 1`)],
);

/**
 * Área "Sobre" (divulgação de quem hospeda o site): uma linha só (id = 1). Sem
 * linha ou com `enabled = false`, o site fica como está.
 */
export const aboutSettings = pgTable(
  "about_settings",
  {
    id: integer("id").primaryKey().default(1),
    enabled: boolean("enabled").notNull().default(false),
    placement: text("placement").$type<"card" | "strip">().notNull().default("card"),
    displayName: text("display_name"),
    tagline: text("tagline"),
    avatarUrl: text("avatar_url"),
    avatarShape: text("avatar_shape").$type<"round" | "square">().notNull().default("round"),
    bio: text("bio"),
    primaryButtonLabel: text("primary_button_label"),
    primaryButtonUrl: text("primary_button_url"),
    links: jsonb("links").$type<StoredAboutLink[]>().notNull().default(sql`'[]'::jsonb`),
    works: jsonb("works").$type<StoredAboutWork[]>().notNull().default(sql`'[]'::jsonb`),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("about_settings_single_row", sql`${t.id} = 1`),
    check("about_settings_placement", sql`${t.placement} in ('card', 'strip')`),
    check("about_settings_avatar_shape", sql`${t.avatarShape} in ('round', 'square')`),
  ],
);

export const votingStatusEnum = pgEnum("voting_status", ["draft", "open", "closed"]);

export const editions = pgTable(
  "editions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    year: integer("year").notNull(),
    votingStatus: votingStatusEnum("voting_status").notNull().default("draft"),
    isActive: boolean("is_active").notNull().default(false),
    /** Visual da edição; nulo = padrão. */
    accentColor: text("accent_color"),
    bannerColor: text("banner_color"),
    bannerUrl: text("banner_url"),
    /** Agendamento (gravado em UTC); nulo = sem agendamento. Ver src/lib/schedule.ts. */
    opensAt: timestamp("opens_at", { withTimezone: true }),
    closesAt: timestamp("closes_at", { withTimezone: true }),
    /**
     * Publicação dos resultados. Padrão (hide_results = false): públicos ao encerrar.
     * hide_results = true: ocultos até results_at (nulo = ocultos até o admin publicar).
     * Ver resultsArePublic em src/lib/schedule.ts.
     */
    hideResults: boolean("hide_results").notNull().default(false),
    resultsAt: timestamp("results_at", { withTimezone: true }),
    /** Ordem de revelação no modo cerimônia (ids de categorias); nulo = ordem da página. */
    ceremonyOrder: jsonb("ceremony_order").$type<number[]>(),
    /**
     * Revelação ao vivo: ids de categorias já liberadas ao público, na ordem em que
     * saíram. [] = ao vivo, nada revelado ainda. Nulo ou um número (marca de
     * interrupção, ver src/lib/live-reveal-sql.ts) = sem revelação ao vivo.
     */
    liveRevealIds: jsonb("live_reveal_ids").$type<number[] | number>(),
    /** Contagem regressiva na tela: nenhuma, faixa ou caixa. */
    countdownMode: text("countdown_mode").$type<"none" | "banner" | "box">().notNull().default("banner"),
    createdAt: createdAt(),
  },
  (t) => [
    // No máximo uma edição ativa.
    uniqueIndex("editions_one_active_idx")
      .on(t.isActive)
      .where(sql`${t.isActive} = true`),
    check("editions_countdown_mode", sql`${t.countdownMode} in ('none', 'banner', 'box')`),
    check("editions_results_at_hidden", sql`${t.resultsAt} is null or ${t.hideResults}`),
    check(
      "editions_results_order",
      sql`${t.resultsAt} is null or ${t.closesAt} is null or ${t.resultsAt} >= ${t.closesAt}`,
    ),
    check(
      "editions_schedule_order",
      sql`${t.opensAt} is null or ${t.closesAt} is null or ${t.closesAt} > ${t.opensAt}`,
    ),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    editionId: integer("edition_id")
      .notNull()
      .references(() => editions.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Visual da categoria; nulo = padrão. */
    color: text("color"),
    imageUrl: text("image_url"),
    bannerUrl: text("banner_url"),
    /** Repete o banner até o fim da seção (só vale com banner). */
    bannerRepeat: boolean("banner_repeat").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [unique("categories_edition_slug_unique").on(t.editionId, t.slug)],
);

export const games = pgTable(
  "games",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    description: text("description"),
    /** Colunas antigas, mantidas em sincronia com o link Steam (ver game_links). */
    steamUrl: text("steam_url"),
    steamAppId: integer("steam_app_id").unique(),
    imageUrl: text("image_url").notNull(),
    /** Formato da capa: "wide" (banner) ou "icon" (ícone quadrado de apps). */
    coverStyle: text("cover_style").$type<"wide" | "icon">().notNull().default("wide"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check("games_cover_style", sql`${t.coverStyle} in ('wide', 'icon')`)],
);

/**
 * Lojas aceitas em game_links.store. Escrita à mão (sem importar stores.ts em tempo de execução,
 * porque o drizzle-kit e o seed rodam fora do Next); um teste garante que é igual a STORE_IDS.
 */
export const GAME_LINK_STORES = [
  "steam",
  "gog",
  "nintendo",
  "google_play",
  "app_store",
  "epic",
  "itch",
  "playstation",
  "xbox",
  "other",
] as const satisfies readonly StoreId[];

/** Links de lojas de um jogo. sort_order 0 = link principal (o do botão do cartão). */
export const gameLinks = pgTable(
  "game_links",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    gameId: integer("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    store: text("store").$type<StoreId>().notNull(),
    /** Link normalizado/final (sempre https). */
    url: text("url").notNull(),
    /** Steam = appId; App Store = trackId; Google Play = pacote; GOG/Nintendo = slug. Manuais = nulo. */
    externalId: text("external_id"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "game_links_store",
      sql`${t.store} in (${sql.raw(GAME_LINK_STORES.map((id) => `'${id}'`).join(", "))})`,
    ),
    check("game_links_url_https", sql`${t.url} like 'https://%'`),
    // NULLs são distintos: links manuais (sem identificador) não colidem.
    unique("game_links_store_external_unique").on(t.store, t.externalId),
    unique("game_links_game_url_unique").on(t.gameId, t.url),
    index("game_links_game_order_idx").on(t.gameId, t.sortOrder),
  ],
);

export const categoryGames = pgTable(
  "category_games",
  {
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    gameId: integer("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.gameId] })],
);

export const votes = pgTable(
  "votes",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    categoryId: integer("category_id").notNull(),
    gameId: integer("game_id").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // 1 voto por usuário e categoria.
    primaryKey({ columns: [t.userId, t.categoryId] }),
    // Só é possível votar em um jogo indicado na categoria.
    foreignKey({
      name: "votes_nominee_fk",
      columns: [t.categoryId, t.gameId],
      foreignColumns: [categoryGames.categoryId, categoryGames.gameId],
    }).onDelete("cascade"),
  ],
);
