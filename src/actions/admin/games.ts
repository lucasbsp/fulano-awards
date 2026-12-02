"use server";

import { and, eq, inArray, max, ne } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, type Db } from "@/db";
import { categories, categoryGames, games } from "@/db/schema";
import { requireAdmin } from "@/lib/dal";
import { isUniqueViolation } from "@/lib/db-errors";
import { getActiveEdition } from "@/lib/queries";
import { parseSteamAppId, steamHeaderUrl } from "@/lib/steam";
import { fetchSteamApp } from "@/lib/steam-store";
import { deleteStoredImage, ImageError, saveImage } from "@/lib/storage";
import type { ActionResult, FormState, SteamLookupDTO } from "@/lib/types";
import {
  fieldErrorsFrom,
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

/**
 * Valida e grava o jogo (novo ou existente). Sem checagem de acesso: quem chama
 * é uma action que já passou por `requireAdmin`.
 */
async function writeGame(formData: FormData): Promise<FormState> {
  const parsed = gameSchema.safeParse({
    id: textField(formData, "id"),
    name: textField(formData, "name"),
    description: textField(formData, "description"),
    steamUrl: textField(formData, "steamUrl"),
    categoryIds: formData.getAll("categoryIds"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const { id, name, description, steamUrl } = parsed.data;
  const categoryIds = [...new Set(parsed.data.categoryIds)];

  const edition = await getActiveEdition();
  if (!edition) return { message: "Não há edição ativa." };

  const db = await getDb();
  const editionCategoryIds = await listCategoryIds(db, edition.id);
  if (categoryIds.some((categoryId) => !editionCategoryIds.includes(categoryId))) {
    return { fieldErrors: { categoryIds: INVALID_CATEGORY } };
  }

  let existing: { imageUrl: string } | undefined;
  if (id) {
    [existing] = await db.select({ imageUrl: games.imageUrl }).from(games).where(eq(games.id, id));
    if (!existing) return { message: "Jogo não encontrado." };
  }

  const appId = steamUrl ? parseSteamAppId(steamUrl) : null;
  if (steamUrl && !appId) return { fieldErrors: { steamUrl: INVALID_STEAM_LINK } };
  if (appId) {
    const sameApp = eq(games.steamAppId, appId);
    const [duplicate] = await db
      .select({ id: games.id })
      .from(games)
      .where(id ? and(sameApp, ne(games.id, id)) : sameApp);
    if (duplicate) return { fieldErrors: { steamUrl: DUPLICATE_GAME } };
  }

  // Capa: link da Steam, senão arquivo enviado, senão a atual.
  const cover = formData.get("cover");
  let imageUrl = existing?.imageUrl;
  let uploaded: string | null = null;
  if (appId) {
    imageUrl = (await fetchSteamApp(appId)).headerImage ?? steamHeaderUrl(appId);
  } else if (cover instanceof File && cover.size > 0) {
    try {
      uploaded = await saveImage(cover, "covers");
    } catch (error) {
      if (!(error instanceof ImageError)) throw error;
      return { fieldErrors: { cover: error.message } };
    }
    imageUrl = uploaded;
  }
  if (!imageUrl) {
    return {
      fieldErrors: { cover: "Envie uma capa ou informe o link da Steam." },
    };
  }

  const values = {
    name,
    description,
    imageUrl,
    steamAppId: appId,
    steamUrl: appId ? `https://store.steampowered.com/app/${appId}/` : null,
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
    return { fieldErrors: { steamUrl: DUPLICATE_GAME } };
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

/** Primeira etapa do cadastro rápido: o que se sabe sobre o link, sem gravar nada. */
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

/** Segunda etapa: cadastra um jogo novo a partir do link da Steam. */
export async function quickAddGame(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/jogos");
  // Só cria, e a capa é sempre a da Steam.
  formData.delete("id");
  formData.delete("cover");
  if (!parseSteamAppId(textField(formData, "steamUrl"))) {
    return { fieldErrors: { steamUrl: INVALID_STEAM_LINK } };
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
