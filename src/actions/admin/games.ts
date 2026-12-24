"use server";

import { and, asc, eq, inArray, max, ne, or } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, type Db } from "@/db";
import { categories, categoryGames, gameLinks, games } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { getActiveEdition } from "@/lib/queries";
import { normalizeText } from "@/lib/search";
import { parseSteamAppId, steamHeaderUrl } from "@/lib/steam";
import { fetchSteamApp } from "@/lib/steam-store";
import { readStoreLink } from "@/lib/store-lookup";
import {
  parseStoreLink,
  STORES,
  type StoreId,
  type StoreLink,
  validateStoreCover,
} from "@/lib/stores";
import { deleteStoredImage, ImageError, saveImage } from "@/lib/storage";
import type { ActionResult, FormState, GameLinkLookupDTO, SteamLookupDTO } from "@/lib/types";
import {
  gameCategoriesSchema,
  gameSchema,
  idSchema,
  textField,
} from "@/lib/validation";

const DUPLICATE_GAME = "Este jogo já está cadastrado";
const INVALID_CATEGORY = "Categoria inválida. Recarregue a página.";
const INVALID_STEAM_LINK = "Use o link da página do jogo: https://store.steampowered.com/app/...";

const notFoundResult: ActionResult<null> = {
  ok: false,
  error: "invalid",
  message: "Jogo não encontrado.",
};

async function listCategoryIds(db: Db, editionId: number): Promise<number[]> {
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.editionId, editionId));
  return rows.map((row) => row.id);
}

/**
 * Ajusta as categorias do jogo por diff (nunca apaga e reinsere: isso apagaria
 * os votos). Só mexe nas categorias da edição ativa.
 */
async function syncCategories(
  db: Db,
  gameId: number,
  editionCategoryIds: number[],
  wanted: number[],
): Promise<void> {
  const current = await db
    .select({ categoryId: categoryGames.categoryId })
    .from(categoryGames)
    .where(
      and(eq(categoryGames.gameId, gameId), inArray(categoryGames.categoryId, editionCategoryIds)),
    );
  const currentIds = new Set(current.map((row) => row.categoryId));

  for (const categoryId of wanted) {
    if (currentIds.has(categoryId)) continue;
    const [last] = await db
      .select({ value: max(categoryGames.sortOrder) })
      .from(categoryGames)
      .where(eq(categoryGames.categoryId, categoryId));
    await db
      .insert(categoryGames)
      .values({ categoryId, gameId, sortOrder: (last?.value ?? -1) + 1 })
      .onConflictDoNothing();
  }

  const removed = [...currentIds].filter((categoryId) => !wanted.includes(categoryId));
  if (removed.length > 0) {
    await db
      .delete(categoryGames)
      .where(and(eq(categoryGames.gameId, gameId), inArray(categoryGames.categoryId, removed)));
  }
}

type LinkRow = { index: number; text: string };

/**
 * Links enviados pelo formulário (`linkUrl` repetido). O índice é a posição da linha
 * no formulário (linhas vazias contam), para os erros caírem na linha certa.
 * Sem nenhum `linkUrl`, vale o campo antigo `steamUrl` como linha 0 (UI antiga).
 */
function collectLinkRows(formData: FormData): { rows: LinkRow[]; legacy: boolean } {
  if (formData.has("linkUrl")) {
    const rows = formData
      .getAll("linkUrl")
      .map((value, index) => ({ index, text: typeof value === "string" ? value.trim() : "" }))
      .filter((row) => row.text !== "");
    return { rows, legacy: false };
  }
  const steam = textField(formData, "steamUrl").trim();
  return { rows: steam ? [{ index: 0, text: steam }] : [], legacy: true };
}

/** Endereço que será gravado: o da Steam é sempre o canônico (/app/<id>/). */
function normalizedUrl(link: StoreLink): string {
  return link.store === "steam" && link.externalId
    ? STORES.steam.canonicalUrl!(new URL(link.url), link.externalId)
    : link.url;
}

const linkKey = (index: number) => `link-${index}`;

/** Erro de uma linha de link; na UI antiga a linha 0 também aparece em `steamUrl`. */
function linkErrors(index: number, message: string, legacy: boolean): Record<string, string> {
  return { [linkKey(index)]: message, ...(legacy && index === 0 ? { steamUrl: message } : {}) };
}

type ParsedLink = { index: number; link: StoreLink };

/** Jogos que já têm algum destes links (mesma loja e identificador), exceto `exceptGameId`. */
async function findDuplicateLinks(db: Db, links: ParsedLink[], exceptGameId?: number) {
  const withId = links.filter((item) => item.link.externalId !== null);
  if (withId.length === 0) return [];
  const sameLink = or(
    ...withId.map((item) =>
      and(eq(gameLinks.store, item.link.store), eq(gameLinks.externalId, item.link.externalId!)),
    ),
  );
  const rows = await db
    .select({
      store: gameLinks.store,
      externalId: gameLinks.externalId,
      gameId: games.id,
      gameName: games.name,
    })
    .from(gameLinks)
    .innerJoin(games, eq(games.id, gameLinks.gameId))
    .where(exceptGameId ? and(sameLink, ne(gameLinks.gameId, exceptGameId)) : sameLink);
  return withId.flatMap((item) => {
    const found = rows.find(
      (row) => row.store === item.link.store && row.externalId === item.link.externalId,
    );
    return found ? [{ index: item.index, name: found.gameName }] : [];
  });
}

const duplicateMessage = (name: string) => `Este link já está no jogo "${name}".`;

type PreviousGame = {
  name: string;
  description: string | null;
  imageUrl: string;
  coverStyle: "wide" | "icon";
  steamUrl: string | null;
  steamAppId: number | null;
};

type StoredLink = { store: StoreId; url: string; externalId: string | null; sortOrder: number };

/**
 * Desfaz um salvamento que falhou ao gravar os links (não há transação no driver neon-http):
 * jogo novo é apagado; jogo editado volta aos dados e links anteriores.
 */
async function rollbackGame(
  db: Db,
  gameId: number,
  previous: { game: PreviousGame; links: StoredLink[] } | null,
  uploaded: string | null,
): Promise<void> {
  try {
    if (previous) {
      await db.update(games).set(previous.game).where(eq(games.id, gameId));
      await db.delete(gameLinks).where(eq(gameLinks.gameId, gameId));
      if (previous.links.length > 0) {
        await db.insert(gameLinks).values(previous.links.map((link) => ({ gameId, ...link })));
      }
    } else {
      await db.delete(games).where(eq(games.id, gameId));
    }
  } catch (error) {
    console.error("Falha ao desfazer o salvamento do jogo:", error);
  }
  if (uploaded) await deleteStoredImage(uploaded);
}

/**
 * Valida e grava o jogo (novo ou existente). Sem checagem de acesso: quem chama
 * é uma action que já passou por `requireAdmin`. NUNCA acessa a rede: a leitura
 * das lojas é só uma sugestão feita antes, em `lookupGameLink`.
 */
async function writeGame(formData: FormData): Promise<FormState> {
  const { rows, legacy } = collectLinkRows(formData);
  const parsed = gameSchema.safeParse({
    id: textField(formData, "id"),
    name: textField(formData, "name"),
    description: textField(formData, "description"),
    links: rows.map((row) => row.text),
    primaryLink: textField(formData, "primaryLink"),
    coverSource: textField(formData, "coverSource") || undefined,
    coverUrl: textField(formData, "coverUrl"),
    coverStyle: formData.has("coverStyle") ? textField(formData, "coverStyle") : undefined,
    categoryIds: formData.getAll("categoryIds"),
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const [field, position] = issue.path;
      if (field === "links" && typeof position === "number") {
        Object.assign(errors, { ...linkErrors(rows[position].index, issue.message, legacy), ...errors });
      } else {
        errors[String(field ?? "form")] ??= issue.message;
      }
    }
    return { fieldErrors: errors };
  }
  const { id, name, description } = parsed.data;
  const categoryIds = [...new Set(parsed.data.categoryIds)];

  const edition = await getActiveEdition();
  if (!edition) return { message: "Não há edição ativa." };

  const db = await getDb();
  const editionCategoryIds = await listCategoryIds(db, edition.id);
  if (categoryIds.some((categoryId) => !editionCategoryIds.includes(categoryId))) {
    return { fieldErrors: { categoryIds: INVALID_CATEGORY } };
  }

  let existing: PreviousGame | undefined;
  let previousLinks: StoredLink[] = [];
  if (id) {
    [existing] = await db
      .select({
        name: games.name,
        description: games.description,
        imageUrl: games.imageUrl,
        coverStyle: games.coverStyle,
        steamUrl: games.steamUrl,
        steamAppId: games.steamAppId,
      })
      .from(games)
      .where(eq(games.id, id));
    if (!existing) return { message: "Jogo não encontrado." };
    previousLinks = await db
      .select({
        store: gameLinks.store,
        url: gameLinks.url,
        externalId: gameLinks.externalId,
        sortOrder: gameLinks.sortOrder,
      })
      .from(gameLinks)
      .where(eq(gameLinks.gameId, id))
      .orderBy(asc(gameLinks.sortOrder), asc(gameLinks.id));
  }

  // UI antiga: o formulário só conhece a Steam; os outros links do jogo são preservados.
  const linkRows = [...rows];
  if (legacy) {
    for (const previous of previousLinks) {
      if (previous.store !== "steam") {
        linkRows.push({ index: linkRows.length + 100, text: previous.url });
      }
    }
  }

  // Cada link: loja e identificador; repetidos no formulário dão erro na segunda linha.
  const errors: Record<string, string> = {};
  const links: ParsedLink[] = [];
  const seen = new Set<string>();
  for (const row of linkRows) {
    const result = parseStoreLink(row.text);
    if (!result.ok) {
      Object.assign(errors, linkErrors(row.index, result.message, legacy));
      continue;
    }
    result.link.url = normalizedUrl(result.link);
    const keys = [`url:${result.link.url}`];
    if (result.link.externalId) keys.push(`id:${result.link.store}:${result.link.externalId}`);
    if (keys.some((key) => seen.has(key))) {
      Object.assign(errors, linkErrors(row.index, "Este link está repetido.", legacy));
      continue;
    }
    for (const key of keys) seen.add(key);
    links.push({ index: row.index, link: result.link });
  }
  if (Object.keys(errors).length > 0) return { fieldErrors: errors };

  // O principal vem primeiro; os demais mantêm a ordem do formulário.
  const primary = links.find((item) => item.index === parsed.data.primaryLink) ?? links[0];
  const ordered = primary ? [primary, ...links.filter((item) => item !== primary)] : [];

  const duplicates = await findDuplicateLinks(db, ordered, id);
  if (duplicates.length > 0) {
    for (const duplicate of duplicates) {
      Object.assign(errors, linkErrors(duplicate.index, duplicateMessage(duplicate.name), legacy));
    }
    return { fieldErrors: errors };
  }

  // Capa, sem rede: arquivo enviado, capa sugerida pela loja, capa atual, capa da Steam.
  const steamItem = ordered.find((item) => item.link.store === "steam" && item.link.externalId);
  const steamAppId = steamItem ? Number(steamItem.link.externalId) : null;
  const cover = formData.get("cover");
  const source = parsed.data.coverSource;
  let imageUrl: string | undefined;
  let uploaded: string | null = null;
  if (cover instanceof File && cover.size > 0) {
    try {
      uploaded = await saveImage(cover, "covers");
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      return { fieldErrors: { cover: error.message } };
    }
    imageUrl = uploaded;
  } else if (source === "store") {
    if (!validateStoreCover(parsed.data.coverUrl)) {
      return {
        fieldErrors: { cover: "Essa capa não é de uma loja conhecida. Envie uma imagem." },
      };
    }
    imageUrl = parsed.data.coverUrl;
  } else if ((source === "keep" || source === undefined) && existing) {
    // Sem escolha explícita, editar um jogo mantém a capa atual.
    imageUrl = existing.imageUrl;
  } else if (steamAppId) {
    imageUrl = steamHeaderUrl(steamAppId);
  }
  if (!imageUrl) return { fieldErrors: { cover: "Envie uma capa." } };

  const values = {
    name,
    description,
    imageUrl,
    coverStyle: formData.has("coverStyle") ? parsed.data.coverStyle : (existing?.coverStyle ?? "wide"),
    // Colunas antigas: o link Steam do jogo (ou nada).
    steamAppId,
    steamUrl: steamItem ? steamItem.link.url : null,
  };

  let gameId: number;
  try {
    if (id) {
      await db.update(games).set(values).where(eq(games.id, id));
      gameId = id;
    } else {
      [{ id: gameId }] = await db.insert(games).values(values).returning({ id: games.id });
    }
  } catch (error) {
    if (uploaded) await deleteStoredImage(uploaded);
    if (!isUniqueViolation(error)) throw error;
    // Outro jogo ainda com este appId nas colunas antigas.
    return { fieldErrors: linkErrors(steamItem?.index ?? 0, DUPLICATE_GAME, legacy) };
  }

  try {
    await db.delete(gameLinks).where(eq(gameLinks.gameId, gameId));
    if (ordered.length > 0) {
      await db.insert(gameLinks).values(
        ordered.map(({ link }, position) => ({
          gameId,
          store: link.store,
          url: link.url,
          externalId: link.externalId,
          sortOrder: position,
        })),
      );
    }
  } catch (error) {
    await rollbackGame(db, gameId, existing ? { game: existing, links: previousLinks } : null, uploaded);
    if (!isUniqueViolation(error)) throw error;
    const raced = await findDuplicateLinks(db, ordered, id);
    if (raced.length === 0) {
      return { message: "Não foi possível salvar: um dos links já está em outro jogo." };
    }
    for (const duplicate of raced) {
      Object.assign(errors, linkErrors(duplicate.index, duplicateMessage(duplicate.name), legacy));
    }
    return { fieldErrors: errors };
  }

  await syncCategories(db, gameId, editionCategoryIds, categoryIds);

  if (existing && existing.imageUrl !== imageUrl) await deleteStoredImage(existing.imageUrl);

  return { ok: true, message: `${name} cadastrado.` };
}

export async function saveGame(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/jogos");

  const result = await writeGame(formData);
  if (!result.ok) return result;

  // Sem isto o redirect mostraria por um instante a lista antiga do cache do cliente.
  revalidatePath("/admin", "layout");
  redirect("/admin/jogos");
}

/**
 * Primeira etapa do cadastro rápido, versão para qualquer loja: lê o link e sugere
 * nome e capa, sem gravar nada. Só devolve erro para link inválido; qualquer falha
 * da leitura vira um aviso (`notice`) e o preenchimento passa a ser manual.
 */
export async function lookupGameLink(
  url: string,
  excludeGameId?: number,
): Promise<ActionResult<GameLinkLookupDTO>> {
  await requireAdmin("/admin/jogos");
  const text = z.string().max(500).safeParse(url);
  const result = parseStoreLink(text.success ? text.data : "x".repeat(501));
  if (!result.ok) return { ok: false, error: "invalid", message: result.message };
  const { link } = result;
  const def = STORES[link.store];

  const base = {
    store: link.store,
    storeName: def.name,
    url: normalizedUrl(link),
    externalId: link.externalId,
    automatic: link.automatic,
    suggestion: null,
    duplicate: null,
    sameName: null,
  } satisfies Omit<GameLinkLookupDTO, "notice">;
  const staticNotice: GameLinkLookupDTO["notice"] =
    def.read === "manual" ? "manual_store" : link.notice === "unrecognized" ? "unrecognized" : null;

  const db = await getDb();
  if (link.externalId) {
    const sameLink = and(eq(gameLinks.store, link.store), eq(gameLinks.externalId, link.externalId));
    const [duplicate] = await db
      .select({ id: games.id, name: games.name })
      .from(gameLinks)
      .innerJoin(games, eq(games.id, gameLinks.gameId))
      .where(excludeGameId ? and(sameLink, ne(gameLinks.gameId, excludeGameId)) : sameLink)
      .limit(1);
    // Já cadastrado: não há por que consultar a loja.
    if (duplicate) return { ok: true, data: { ...base, duplicate, notice: staticNotice } };
  }

  // Loja manual ou link fora do padrão: nenhum acesso à rede.
  if (!link.automatic || !link.externalId) {
    return { ok: true, data: { ...base, notice: staticNotice ?? "unavailable" } };
  }

  const read = await readStoreLink({ store: link.store, url: link.url, externalId: link.externalId });
  if (read.status === "unavailable" || read.status === "manual") {
    return { ok: true, data: { ...base, notice: "unavailable" } };
  }

  let sameName: GameLinkLookupDTO["sameName"] = null;
  if (read.name) {
    const wanted = normalizeText(read.name);
    const all = await db.select({ id: games.id, name: games.name }).from(games);
    sameName =
      all.find((game) => game.id !== excludeGameId && normalizeText(game.name) === wanted) ?? null;
  }

  return {
    ok: true,
    data: {
      ...base,
      url: read.finalUrl ?? normalizedUrl(link),
      externalId: read.externalId ?? link.externalId,
      suggestion: { name: read.name, coverUrl: read.coverUrl, coverStyle: read.coverStyle },
      notice: read.status === "partial" ? "partial" : null,
      sameName,
    },
  };
}

/** Primeira etapa do cadastro rápido (UI antiga, só Steam): o que se sabe sobre o link, sem gravar nada. */
export async function lookupSteamGame(steamUrl: string): Promise<ActionResult<SteamLookupDTO>> {
  await requireAdmin("/admin/jogos");
  const parsed = z.string().max(500).safeParse(steamUrl);
  const appId = parsed.success ? parseSteamAppId(parsed.data) : null;
  if (!appId) return { ok: false, error: "invalid", message: INVALID_STEAM_LINK };

  const db = await getDb();
  const [duplicate] = await db
    .select({ id: games.id, name: games.name })
    .from(games)
    .where(eq(games.steamAppId, appId));

  // Jogo já cadastrado: não há por que consultar a Steam.
  const app = duplicate ? null : await fetchSteamApp(appId);

  return {
    ok: true,
    data: {
      appId,
      name: app?.name ?? null,
      coverUrl: app?.headerImage ?? steamHeaderUrl(appId),
      duplicate: duplicate ?? null,
    },
  };
}

/** Segunda etapa: cadastra um jogo novo a partir de um link de qualquer loja (capa por sugestão ou envio). */
export async function quickAddGame(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/jogos");
  // Só cria.
  formData.delete("id");
  const { rows, legacy } = collectLinkRows(formData);
  if (rows.length === 0) {
    return { fieldErrors: linkErrors(0, "Informe o link da loja.", legacy) };
  }

  const result = await writeGame(formData);
  if (result.ok) revalidatePath("/admin", "layout");
  return result;
}

/** Troca as categorias do jogo na edição ativa, direto da lista de jogos. */
export async function setGameCategories(
  gameId: number,
  categoryIds: number[],
): Promise<ActionResult<null>> {
  await requireAdmin("/admin/jogos");
  const parsed = gameCategoriesSchema.safeParse({ gameId, categoryIds });
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalid",
      message: parsed.error.issues[0].message,
    };
  }
  const wanted = [...new Set(parsed.data.categoryIds)];

  const edition = await getActiveEdition();
  if (!edition) return { ok: false, error: "conflict", message: "Não há edição ativa." };

  const db = await getDb();
  const editionCategoryIds = await listCategoryIds(db, edition.id);
  if (wanted.some((categoryId) => !editionCategoryIds.includes(categoryId))) {
    return { ok: false, error: "invalid", message: INVALID_CATEGORY };
  }

  const [game] = await db
    .select({ id: games.id })
    .from(games)
    .where(eq(games.id, parsed.data.gameId));
  if (!game) return notFoundResult;

  await syncCategories(db, game.id, editionCategoryIds, wanted);

  // Como em saveGame: o formulário do jogo em cache não pode ficar com as categorias antigas.
  revalidatePath("/admin", "layout");
  return { ok: true, data: null };
}

export async function deleteGame(id: number): Promise<ActionResult<null>> {
  await requireAdmin("/admin/jogos");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return notFoundResult;

  const db = await getDb();
  const [deleted] = await db
    .delete(games)
    .where(eq(games.id, parsed.data))
    .returning({ imageUrl: games.imageUrl });
  if (!deleted) return notFoundResult;
  await deleteStoredImage(deleted.imageUrl);

  refresh();
  return { ok: true, data: null };
}

export async function removeGameFromCategory(
  categoryId: number,
  gameId: number,
): Promise<ActionResult<null>> {
  await requireAdmin("/admin/categorias");
  const category = idSchema.safeParse(categoryId);
  const game = idSchema.safeParse(gameId);
  if (!category.success || !game.success) return notFoundResult;

  const db = await getDb();
  await db
    .delete(categoryGames)
    .where(and(eq(categoryGames.categoryId, category.data), eq(categoryGames.gameId, game.data)));

  refresh();
  return { ok: true, data: null };
}
