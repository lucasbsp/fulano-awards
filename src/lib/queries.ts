import "server-only";
import { cache } from "react";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import {
  aboutSettings,
  categories,
  categoryGames,
  editions,
  gameLinks,
  games,
  privacySettings,
  siteSettings,
  votes,
} from "@/db/schema";
import {
  DEFAULT_WORK_BUTTON_LABEL,
  isAboutActive,
  MAX_ABOUT_LINKS,
  MAX_ABOUT_WORKS,
  safeHttpsUrl,
} from "@/lib/about";
import { normalizeHex } from "@/lib/colors";
import { effectiveStatusSql, resultsPublicSql, serverNowSql } from "@/lib/edition-status";
import { isUndefinedColumn, isUndefinedTable } from "@/lib/db-errors";
import { liveResults, type LiveResults } from "@/lib/live-reveal";
import { buildCeremony, type CeremonyCategory } from "@/lib/ceremony";
import { editionTitle } from "@/lib/edition-title";
import { safeImageSrc } from "@/lib/image-input";
import { DEFAULT_SITE_NAME } from "@/lib/site";
import type { StoreId } from "@/lib/stores";
import { winnerIds } from "@/lib/winners";
import type {
  AboutLinkDTO,
  AboutSettingsDTO,
  AboutWorkDTO,
  CatalogDTO,
  CategoryResultDTO,
  EditionDTO,
  NomineeDTO,
  SiteSettingsDTO,
} from "@/lib/types";

// Toda leitura começa com `await connection()`: o build nunca toca no banco.

export type EditionInfo = EditionDTO;

export type EditionListItem = EditionInfo & {
  isActive: boolean;
  categoryCount: number;
  voteCount: number;
};

export type CategoryListItem = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  color: string | null;
  imageUrl: string | null;
  bannerUrl: string | null;
  bannerRepeat: boolean;
  voteCount: number;
  games: { id: number; name: string; voteCount: number }[];
};

export type GameListItem = {
  id: number;
  name: string;
  imageUrl: string;
  coverStyle: "wide" | "icon";
  /** Categorias da edição ativa, com os votos que o jogo tem em cada uma. */
  categories: { id: number; name: string; voteCount: number }[];
  /** Votos em todas as edições: é o que a exclusão do jogo apaga. */
  voteCount: number;
};

export type GameDetail = {
  id: number;
  name: string;
  description: string | null;
  imageUrl: string;
  coverStyle: "wide" | "icon";
  /** Todos os links do jogo, o principal primeiro. */
  links: { store: StoreId; url: string }[];
  /** Categorias da edição ativa. */
  categoryIds: number[];
  votesByCategory: Record<number, number>;
};

// Cores e links são conferidos também na leitura: o valor vai para CSS e <img>.
// Datas do agendamento viram ISO UTC (texto) para cruzar a fronteira servidor/cliente.
function withSafeEditionVisual<
  T extends {
    accentColor: string | null;
    bannerColor: string | null;
    bannerUrl: string | null;
    opensAt: Date | null;
    closesAt: Date | null;
    resultsAt: Date | null;
  },
>(edition: T) {
  return {
    ...edition,
    opensAt: edition.opensAt?.toISOString() ?? null,
    closesAt: edition.closesAt?.toISOString() ?? null,
    resultsAt: edition.resultsAt?.toISOString() ?? null,
    accentColor: normalizeHex(edition.accentColor),
    bannerColor: normalizeHex(edition.bannerColor),
    bannerUrl: safeImageSrc(edition.bannerUrl),
  };
}

function withSafeCategoryVisual<
  T extends {
    color: string | null;
    imageUrl: string | null;
    bannerUrl: string | null;
  },
>(category: T): T {
  return {
    ...category,
    color: normalizeHex(category.color),
    imageUrl: safeImageSrc(category.imageUrl),
    bannerUrl: safeImageSrc(category.bannerUrl),
  };
}

/** Valores gravados (nulos = padrão). Para o admin: falhas aparecem como erro. */
export async function getStoredSiteSettings() {
  await connection();
  const db = await getDb();
  const [row] = await db
    .select({
      siteName: siteSettings.siteName,
      primaryColor: siteSettings.primaryColor,
      logoUrl: siteSettings.logoUrl,
      faviconUrl: siteSettings.faviconUrl,
    })
    .from(siteSettings)
    .where(eq(siteSettings.id, 1));
  return {
    siteName: row?.siteName?.trim() || null,
    primaryColor: normalizeHex(row?.primaryColor),
    logoUrl: safeImageSrc(row?.logoUrl ?? null),
    faviconUrl: safeImageSrc(row?.faviconUrl ?? null),
  };
}

/**
 * Identidade visual do site (título, cabeçalho, cor). É usada no layout: se a
 * leitura falhar, vale o padrão em vez de derrubar todas as páginas.
 */
export const getSiteSettings = cache(async (): Promise<SiteSettingsDTO> => {
  // Fora do catch: no prerender, connection() interrompe a renderização de propósito.
  await connection();
  try {
    const stored = await getStoredSiteSettings();
    return { ...stored, siteName: stored.siteName ?? DEFAULT_SITE_NAME };
  } catch (error) {
    console.error(error);
    return { siteName: DEFAULT_SITE_NAME, primaryColor: null, logoUrl: null, faviconUrl: null };
  }
});

type PrivacySettings = { contactEmail: string | null; body: string | null };

const DEFAULT_PRIVACY: PrivacySettings = { contactEmail: null, body: null };

async function readPrivacySettings(): Promise<PrivacySettings> {
  const db = await getDb();
  const [row] = await db
    .select({
      contactEmail: privacySettings.contactEmail,
      body: privacySettings.body,
    })
    .from(privacySettings)
    .where(eq(privacySettings.id, 1));
  return row ?? DEFAULT_PRIVACY;
}

/**
 * Privacidade gravada, para o admin. `null` = a tabela ainda não existe; outras
 * falhas aparecem como erro, para não salvar o padrão por cima.
 */
export async function getStoredPrivacySettings(): Promise<PrivacySettings | null> {
  await connection();
  try {
    return await readPrivacySettings();
  } catch (error) {
    if (isUndefinedTable(error)) return null;
    throw error;
  }
}

/** Privacidade da página pública: se a leitura falhar, vale o texto padrão sem e-mail. */
export async function getPrivacySettings(): Promise<PrivacySettings> {
  // Fora do catch: no prerender, connection() interrompe a renderização de propósito.
  await connection();
  try {
    return await readPrivacySettings();
  } catch (error) {
    console.error(error);
    return DEFAULT_PRIVACY;
  }
}

const DEFAULT_ABOUT: AboutSettingsDTO = {
  enabled: false,
  placement: "card",
  displayName: "",
  tagline: "",
  avatarUrl: null,
  avatarShape: "round",
  bio: null,
  primaryButton: null,
  links: [],
  works: [],
};

const asText = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Lê o jsonb com cuidado: o que não for válido é descartado, nunca quebra a página. */
function toAboutLinks(value: unknown): AboutLinkDTO[] {
  if (!Array.isArray(value)) return [];
  const links: AboutLinkDTO[] = [];
  for (const item of value.slice(0, MAX_ABOUT_LINKS)) {
    const label = asText(item?.label);
    const url = safeHttpsUrl(item?.url);
    if (label && url) links.push({ label, url });
  }
  return links;
}

function toAboutWorks(value: unknown): AboutWorkDTO[] {
  if (!Array.isArray(value)) return [];
  const works: AboutWorkDTO[] = [];
  for (const item of value.slice(0, MAX_ABOUT_WORKS)) {
    const title = asText(item?.title);
    const url = safeHttpsUrl(item?.url);
    if (!title || !url) continue;
    works.push({
      title,
      description: asText(item?.description),
      imageUrl: safeImageSrc(typeof item?.imageUrl === "string" ? item.imageUrl : null),
      url,
      buttonLabel: asText(item?.buttonLabel) || DEFAULT_WORK_BUTTON_LABEL,
    });
  }
  return works;
}

async function readAboutSettings(): Promise<AboutSettingsDTO> {
  const db = await getDb();
  const [row] = await db.select().from(aboutSettings).where(eq(aboutSettings.id, 1));
  if (!row) return DEFAULT_ABOUT;
  const label = asText(row.primaryButtonLabel);
  const url = safeHttpsUrl(row.primaryButtonUrl);
  return {
    enabled: row.enabled,
    placement: row.placement === "strip" ? "strip" : "card",
    displayName: asText(row.displayName),
    tagline: asText(row.tagline),
    avatarUrl: safeImageSrc(row.avatarUrl),
    avatarShape: row.avatarShape === "square" ? "square" : "round",
    bio: asText(row.bio) || null,
    primaryButton: label && url ? { label, url } : null,
    links: toAboutLinks(row.links),
    works: toAboutWorks(row.works),
  };
}

/**
 * Área Sobre gravada, para o admin. `null` = a tabela ainda não existe; outras
 * falhas aparecem como erro, para não salvar o padrão por cima.
 */
export async function getStoredAboutSettings(): Promise<AboutSettingsDTO | null> {
  await connection();
  try {
    return await readAboutSettings();
  } catch (error) {
    if (isUndefinedTable(error)) return null;
    throw error;
  }
}

/**
 * Área Sobre com padrões quando não há linha (desligada). Se a leitura falhar
 * (ex.: migration pendente), vale o padrão: o site fica como estava.
 */
export const getAboutSettings = cache(async (): Promise<AboutSettingsDTO> => {
  // Fora do catch: no prerender, connection() interrompe a renderização de propósito.
  await connection();
  try {
    return await readAboutSettings();
  } catch (error) {
    if (!isUndefinedTable(error)) console.error(error);
    return DEFAULT_ABOUT;
  }
});

/** A área Sobre para as páginas públicas, ou `null` quando não está ativa. */
export async function getPublicAbout(): Promise<AboutSettingsDTO | null> {
  const about = await getAboutSettings();
  return isAboutActive(about) ? about : null;
}

export async function getActiveEdition(): Promise<EditionInfo | null> {
  await connection();
  const db = await getDb();
  const [edition] = await db
    .select({
      id: editions.id,
      name: editions.name,
      year: editions.year,
      votingStatus: effectiveStatusSql,
      opensAt: editions.opensAt,
      closesAt: editions.closesAt,
      hideResults: editions.hideResults,
      resultsAt: editions.resultsAt,
      resultsPublic: resultsPublicSql,
      countdownMode: editions.countdownMode,
      serverNow: serverNowSql,
      accentColor: editions.accentColor,
      bannerColor: editions.bannerColor,
      bannerUrl: editions.bannerUrl,
    })
    .from(editions)
    .where(eq(editions.isActive, true))
    .limit(1);
  return edition ? withSafeEditionVisual(edition) : null;
}

/** Edição ativa com categorias e indicados, sem contagem de votos (é pública). */
export async function getActiveCatalog(): Promise<CatalogDTO> {
  await connection();
  const active = await getActiveEdition();
  if (!active) return null;
  // Vai para o navegador: a data dos resultados só depois do encerramento.
  const edition =
    active.votingStatus === "closed" ? active : { ...active, resultsAt: null };
  // Antes de começar, os indicados nem saem do servidor.
  if (edition.votingStatus === "draft") return { edition, categories: [] };

  const db = await getDb();
  const [categoryRows, nomineeRows, linkRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        color: categories.color,
        imageUrl: categories.imageUrl,
        bannerUrl: categories.bannerUrl,
        bannerRepeat: categories.bannerRepeat,
      })
      .from(categories)
      .where(eq(categories.editionId, edition.id))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        categoryId: categoryGames.categoryId,
        id: games.id,
        name: games.name,
        imageUrl: games.imageUrl,
        coverStyle: games.coverStyle,
        steamUrl: games.steamUrl,
        description: games.description,
      })
      .from(categoryGames)
      .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
      .innerJoin(games, eq(games.id, categoryGames.gameId))
      .where(eq(categories.editionId, edition.id))
      .orderBy(asc(categoryGames.sortOrder), asc(games.name)),
    // Uma consulta só para os links dos jogos da edição (o primeiro de cada jogo é o principal).
    db
      .select({ gameId: gameLinks.gameId, store: gameLinks.store, url: gameLinks.url })
      .from(gameLinks)
      .where(
        inArray(
          gameLinks.gameId,
          db
            .select({ id: categoryGames.gameId })
            .from(categoryGames)
            .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
            .where(eq(categories.editionId, edition.id)),
        ),
      )
      .orderBy(asc(gameLinks.gameId), asc(gameLinks.sortOrder), asc(gameLinks.id)),
  ]);

  // O principal é o de menor sort_order; se o endereço gravado não for https seguro, o jogo fica sem link.
  const primaryLinkBy = new Map<number, { url: string; store: StoreId } | null>();
  for (const row of linkRows) {
    if (primaryLinkBy.has(row.gameId)) continue;
    const url = safeHttpsUrl(row.url);
    primaryLinkBy.set(row.gameId, url ? { url, store: row.store } : null);
  }

  const nomineesBy = new Map<number, NomineeDTO[]>();
  for (const { categoryId, steamUrl, ...row } of nomineeRows) {
    // Rede de segurança: sem linhas em game_links, o steam_url antigo vale como link Steam.
    const steamFallback = steamUrl ? safeHttpsUrl(steamUrl) : null;
    const nominee: NomineeDTO = {
      ...row,
      imageUrl: safeImageSrc(row.imageUrl) ?? "",
      link: primaryLinkBy.has(row.id)
        ? (primaryLinkBy.get(row.id) ?? null)
        : steamFallback
          ? { url: steamFallback, store: "steam" }
          : null,
    };
    const list = nomineesBy.get(categoryId);
    if (list) list.push(nominee);
    else nomineesBy.set(categoryId, [nominee]);
  }

  return {
    edition,
    categories: categoryRows.map((category) => ({
      ...withSafeCategoryVisual(category),
      nominees: nomineesBy.get(category.id) ?? [],
    })),
  };
}

/** Votos da pessoa na edição ativa: categoria -> jogo. */
export async function getMyVotes(
  userId: string,
): Promise<Record<number, number>> {
  await connection();
  const db = await getDb();
  const rows = await db
    .select({ categoryId: votes.categoryId, gameId: votes.gameId })
    .from(votes)
    .innerJoin(categories, eq(categories.id, votes.categoryId))
    .innerJoin(editions, eq(editions.id, categories.editionId))
    .where(and(eq(votes.userId, userId), eq(editions.isActive, true)));
  return Object.fromEntries(rows.map((row) => [row.categoryId, row.gameId]));
}

export async function listEditions(): Promise<EditionListItem[]> {
  await connection();
  const db = await getDb();
  const [rows, categoryCounts, voteCounts] = await Promise.all([
    db
      .select({
        id: editions.id,
        name: editions.name,
        year: editions.year,
        votingStatus: effectiveStatusSql,
        opensAt: editions.opensAt,
        closesAt: editions.closesAt,
        hideResults: editions.hideResults,
        resultsAt: editions.resultsAt,
        resultsPublic: resultsPublicSql,
        countdownMode: editions.countdownMode,
        serverNow: serverNowSql,
        isActive: editions.isActive,
        accentColor: editions.accentColor,
        bannerColor: editions.bannerColor,
        bannerUrl: editions.bannerUrl,
      })
      .from(editions)
      .orderBy(desc(editions.year), desc(editions.id)),
    db
      .select({ editionId: categories.editionId, total: count() })
      .from(categories)
      .groupBy(categories.editionId),
    db
      .select({ editionId: categories.editionId, total: count() })
      .from(votes)
      .innerJoin(categories, eq(categories.id, votes.categoryId))
      .groupBy(categories.editionId),
  ]);

  const categoriesBy = new Map(
    categoryCounts.map((row) => [row.editionId, row.total]),
  );
  const votesBy = new Map(voteCounts.map((row) => [row.editionId, row.total]));

  return rows.map((row) => ({
    ...withSafeEditionVisual(row),
    categoryCount: categoriesBy.get(row.id) ?? 0,
    voteCount: votesBy.get(row.id) ?? 0,
  }));
}

/** Categorias da edição, em ordem, com os jogos indicados e seus votos. */
async function loadCategories(editionId: number) {
  const db = await getDb();
  const [categoryRows, nomineeRows, voteRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        color: categories.color,
        imageUrl: categories.imageUrl,
        bannerUrl: categories.bannerUrl,
        bannerRepeat: categories.bannerRepeat,
      })
      .from(categories)
      .where(eq(categories.editionId, editionId))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        categoryId: categoryGames.categoryId,
        id: games.id,
        name: games.name,
        imageUrl: games.imageUrl,
        coverStyle: games.coverStyle,
      })
      .from(categoryGames)
      .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
      .innerJoin(games, eq(games.id, categoryGames.gameId))
      .where(eq(categories.editionId, editionId))
      .orderBy(asc(categoryGames.sortOrder), asc(games.name)),
    db
      .select({
        categoryId: votes.categoryId,
        gameId: votes.gameId,
        total: count(),
      })
      .from(votes)
      .innerJoin(categories, eq(categories.id, votes.categoryId))
      .where(eq(categories.editionId, editionId))
      .groupBy(votes.categoryId, votes.gameId),
  ]);

  const votesBy = new Map(
    voteRows.map((row) => [`${row.categoryId}:${row.gameId}`, row.total]),
  );

  return categoryRows.map((category) => {
    const nominees = nomineeRows
      .filter((row) => row.categoryId === category.id)
      .map((row) => ({
        id: row.id,
        name: row.name,
        imageUrl: safeImageSrc(row.imageUrl) ?? "",
        coverStyle: row.coverStyle,
        voteCount: votesBy.get(`${category.id}:${row.id}`) ?? 0,
      }));
    return {
      ...withSafeCategoryVisual(category),
      nominees,
      voteCount: nominees.reduce((sum, nominee) => sum + nominee.voteCount, 0),
    };
  });
}

/** Categorias da edição ativa (vazio se não houver edição ativa). */
export async function listCategories(): Promise<CategoryListItem[]> {
  await connection();
  const edition = await getActiveEdition();
  if (!edition) return [];

  const list = await loadCategories(edition.id);

  return list.map(({ nominees, ...category }) => ({
    ...category,
    games: nominees.map(({ id, name, voteCount }) => ({ id, name, voteCount })),
  }));
}

export async function listGames(): Promise<GameListItem[]> {
  await connection();
  const db = await getDb();
  const [gameRows, linkRows, voteRows] = await Promise.all([
    db
      .select({
        id: games.id,
        name: games.name,
        imageUrl: games.imageUrl,
        coverStyle: games.coverStyle,
      })
      .from(games)
      .orderBy(asc(games.name)),
    db
      .select({
        gameId: categoryGames.gameId,
        id: categories.id,
        name: categories.name,
      })
      .from(categoryGames)
      .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
      .innerJoin(editions, eq(editions.id, categories.editionId))
      .where(eq(editions.isActive, true))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
    db
      .select({
        gameId: votes.gameId,
        categoryId: votes.categoryId,
        total: count(),
      })
      .from(votes)
      .groupBy(votes.gameId, votes.categoryId),
  ]);

  const votesBy = new Map<number, number>();
  const votesByLink = new Map<string, number>();
  for (const row of voteRows) {
    votesBy.set(row.gameId, (votesBy.get(row.gameId) ?? 0) + row.total);
    votesByLink.set(`${row.categoryId}:${row.gameId}`, row.total);
  }

  return gameRows.map((game) => ({
    ...game,
    imageUrl: safeImageSrc(game.imageUrl) ?? "",
    categories: linkRows
      .filter((link) => link.gameId === game.id)
      .map(({ id, name }) => ({
        id,
        name,
        voteCount: votesByLink.get(`${id}:${game.id}`) ?? 0,
      })),
    voteCount: votesBy.get(game.id) ?? 0,
  }));
}

export async function getGame(id: number): Promise<GameDetail | null> {
  await connection();
  const db = await getDb();
  const [game] = await db
    .select({
      id: games.id,
      name: games.name,
      description: games.description,
      steamUrl: games.steamUrl,
      imageUrl: games.imageUrl,
      coverStyle: games.coverStyle,
    })
    .from(games)
    .where(eq(games.id, id))
    .limit(1);
  if (!game) return null;
  const { steamUrl, ...detail } = game;

  const [links, voteRows, storeLinks] = await Promise.all([
    db
      .select({ categoryId: categoryGames.categoryId })
      .from(categoryGames)
      .innerJoin(categories, eq(categories.id, categoryGames.categoryId))
      .innerJoin(editions, eq(editions.id, categories.editionId))
      .where(and(eq(categoryGames.gameId, id), eq(editions.isActive, true)))
      .orderBy(asc(categories.id)),
    db
      .select({ categoryId: votes.categoryId, total: count() })
      .from(votes)
      .where(eq(votes.gameId, id))
      .groupBy(votes.categoryId),
    db
      .select({ store: gameLinks.store, url: gameLinks.url })
      .from(gameLinks)
      .where(eq(gameLinks.gameId, id))
      .orderBy(asc(gameLinks.sortOrder), asc(gameLinks.id)),
  ]);

  // Rede de segurança: sem linhas em game_links, o steam_url antigo vale como link Steam.
  const gameLinksList: { store: StoreId; url: string }[] =
    storeLinks.length === 0 && steamUrl ? [{ store: "steam", url: steamUrl }] : storeLinks;

  return {
    ...detail,
    links: gameLinksList,
    categoryIds: links.map((link) => link.categoryId),
    votesByCategory: Object.fromEntries(
      voteRows.map((row) => [row.categoryId, row.total]),
    ),
  };
}

export type ResultsData = {
  edition: EditionInfo;
  categories: CategoryResultDTO[];
};

/**
 * Coluna da revelação ao vivo, lida à parte: num banco sem a migration o site
 * continua abrindo.
 */
async function readLiveReveal(editionId: number): Promise<number[] | number | null> {
  const db = await getDb();
  try {
    const [row] = await db
      .select({ ids: editions.liveRevealIds })
      .from(editions)
      .where(eq(editions.id, editionId));
    return row?.ids ?? null;
  } catch (error) {
    if (isUndefinedColumn(error)) return null;
    throw error;
  }
}

/** Categorias já liberadas pela revelação ao vivo; `null` = não há. */
async function readLiveRevealIds(editionId: number): Promise<number[] | null> {
  const stored = await readLiveReveal(editionId);
  return Array.isArray(stored) ? stored : null;
}

/** Há cerimônia ao vivo para o público: encerrada, não publicada e com revelação em andamento. */
export async function isLiveRevealActive(edition: EditionInfo | null): Promise<boolean> {
  await connection();
  if (!edition || edition.votingStatus !== "closed" || edition.resultsPublic) return false;
  return (await readLiveRevealIds(edition.id)) !== null;
}

/** "X de N" da revelação em andamento, para o painel. SÓ para chamar depois de requireAdmin. */
export async function getLiveRevealAsAdmin(): Promise<{ revealed: number; total: number } | null> {
  await connection();
  const edition = await getActiveEdition();
  if (!edition || edition.votingStatus !== "closed" || edition.resultsPublic) return null;
  const ids = await readLiveRevealIds(edition.id);
  if (ids === null) return null;
  const { categories: revealed, total } = liveResults(await loadCategories(edition.id), ids);
  return { revealed: revealed.length, total };
}

/**
 * Resultado de `getResultsForViewer`. Com `locked: true` a consulta de votos NÃO
 * foi executada: só vem a edição, para a tela montar a mensagem.
 *   "not-closed": a votação não foi encerrada (edition.votingStatus "draft" ou "open");
 *   "scheduled":  encerrada, resultados ocultos com publicação agendada (edition.resultsAt);
 *   "hidden":     encerrada, resultados ocultos sem data (o admin publica quando quiser).
 */
export type ViewerResults =
  | ({ locked: false } & ResultsData)
  | { locked: true; reason: "not-closed" | "scheduled" | "hidden"; edition: EditionInfo }
  | { locked: true; reason: "live"; edition: EditionInfo; live: LiveResults };

/**
 * Resultados da edição ativa para quem está vendo a página. A decisão de mostrar
 * fica aqui, dentro da consulta: visitante só recebe contagens com `resultsPublic`
 * (relógio do banco); admin sempre recebe. `isAdmin` deve vir da sessão (getViewer).
 * `null` = nenhuma edição ativa.
 */
export async function getResultsForViewer(isAdmin: boolean): Promise<ViewerResults | null> {
  await connection();
  const edition = await getActiveEdition();
  if (!edition) return null;
  if (!isAdmin && !edition.resultsPublic) {
    const ids = edition.votingStatus === "closed" ? await readLiveRevealIds(edition.id) : null;
    if (ids !== null) {
      const live = liveResults(await loadCategories(edition.id), ids);
      return { locked: true, reason: "live", edition, live };
    }
    const reason =
      edition.votingStatus !== "closed" ? "not-closed" : edition.resultsAt ? "scheduled" : "hidden";
    return { locked: true, reason, edition };
  }
  return { locked: false, ...(await buildResults(edition)) };
}

/**
 * Resultados sem nenhuma checagem de publicação: SÓ para chamar depois de
 * requireAdmin / getAdminOrNull (exportação CSV, visão geral do painel).
 */
export async function getResultsAsAdmin(): Promise<ResultsData | null> {
  await connection();
  const edition = await getActiveEdition();
  if (!edition) return null;
  return buildResults(edition);
}

export type CeremonyData = {
  title: string;
  year: number;
  accentColor: string | null;
  resultsPublic: boolean;
  resultsAt: string | null;
  serverNow: string;
  categories: CeremonyCategory[];
  /** Nomes das categorias sem voto, que ficam de fora. */
  skipped: string[];
  /** Quantas já estão liberadas no site; `null` = sem revelação ao vivo. */
  liveRevealed: number | null;
  /** Última interrupção que esta tela viu (ver startLiveReveal). */
  liveStamp: number | null;
};

/**
 * Modo cerimônia da edição ativa, só com a votação encerrada (`null` caso
 * contrário). Ignora a publicação dos resultados: SÓ para chamar depois de
 * requireAdmin.
 */
export async function getCeremonyAsAdmin(): Promise<CeremonyData | null> {
  await connection();
  const edition = await getActiveEdition();
  if (!edition || edition.votingStatus !== "closed") return null;

  const db = await getDb();
  // Lida só aqui: um banco sem a migration quebra apenas esta tela.
  const [[row], list, live] = await Promise.all([
    db
      .select({ ceremonyOrder: editions.ceremonyOrder })
      .from(editions)
      .where(eq(editions.id, edition.id)),
    loadCategories(edition.id),
    readLiveReveal(edition.id),
  ]);

  return {
    title: editionTitle(edition.name, edition.year),
    year: edition.year,
    accentColor: edition.accentColor,
    resultsPublic: edition.resultsPublic,
    resultsAt: edition.resultsAt,
    serverNow: edition.serverNow,
    ...buildCeremony(list, row?.ceremonyOrder),
    liveRevealed:
      Array.isArray(live) && !edition.resultsPublic
        ? liveResults(list, live).categories.length
        : null,
    liveStamp: typeof live === "number" ? live : null,
  };
}

/**
 * Jogos sem voto aparecem e empatados no topo são todos vencedores. Não verifica
 * permissão: use getResultsForViewer ou getResultsAsAdmin.
 */
async function buildResults(edition: EditionInfo): Promise<ResultsData> {
  const list = await loadCategories(edition.id);

  return {
    edition,
    categories: list.map((category) => {
      const total = category.voteCount;
      const winners = winnerIds(category.nominees);
      return {
        categoryId: category.id,
        name: category.name,
        totalVotes: total,
        rows: category.nominees
          .map((nominee) => ({
            gameId: nominee.id,
            name: nominee.name,
            imageUrl: nominee.imageUrl,
            coverStyle: nominee.coverStyle,
            votes: nominee.voteCount,
            percent: total > 0 ? (nominee.voteCount / total) * 100 : 0,
            isWinner: winners.has(nominee.id),
          }))
          .sort(
            (a, b) =>
              b.votes - a.votes || a.name.localeCompare(b.name, "pt-BR"),
          ),
      };
    }),
  };
}
