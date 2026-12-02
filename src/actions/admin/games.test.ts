import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, categoryGames, editions, games } from "@/db/schema";
import type { SteamApp } from "@/lib/steam-store";
import { createTestDb } from "@/test/db";
import {
  lookupSteamGame,
  quickAddGame,
  removeGameFromCategory,
  saveGame,
  setGameCategories,
} from "./games";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  revalidatePath: vi.fn(),
  fetchSteamApp: vi.fn<(appId: number) => Promise<SteamApp>>(),
}));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/steam-store", () => ({ fetchSteamApp: mocks.fetchSteamApp }));
vi.mock("next/cache", () => ({
  refresh: vi.fn(),
  revalidatePath: mocks.revalidatePath,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));

const LINK = "https://store.steampowered.com/app/620/Portal_2/";
const COVER = "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg";

let db: Db;
let categoryIds: number[] = [];

beforeAll(async () => {
  db = await createTestDb();
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026, isActive: true })
    .returning({ id: editions.id });
  const rows = await db
    .insert(categories)
    .values(["a", "b"].map((slug) => ({ editionId: edition.id, slug, name: slug })))
    .returning({ id: categories.id });
  categoryIds = rows.map((row) => row.id);
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.fetchSteamApp.mockResolvedValue({
    name: "Portal 2",
    headerImage: null,
  });
  await db.delete(games);
});

function form(values: Record<string, string> = {}, chosen = categoryIds): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "Portal 2",
    steamUrl: LINK,
    ...values,
  })) {
    data.append(key, value);
  }
  for (const id of chosen) data.append("categoryIds", String(id));
  return data;
}

describe("quickAddGame", () => {
  it("cadastra com appId, capa da CDN e categorias", async () => {
    expect(await quickAddGame({}, form())).toEqual({
      ok: true,
      message: "Portal 2 cadastrado.",
    });

    const [game] = await db.select().from(games);
    expect(game).toMatchObject({
      name: "Portal 2",
      steamAppId: 620,
      imageUrl: COVER,
      steamUrl: "https://store.steampowered.com/app/620/",
    });
    const links = await db.select().from(categoryGames).where(eq(categoryGames.gameId, game.id));
    expect(links.map((link) => link.categoryId).sort()).toEqual([...categoryIds].sort());
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/jogos");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
  });

  it("recusa jogo duplicado", async () => {
    await quickAddGame({}, form());
    expect(await quickAddGame({}, form({ name: "Outro" }))).toEqual({
      fieldErrors: { steamUrl: "Este jogo já está cadastrado" },
    });
    expect(await db.select().from(games)).toHaveLength(1);
  });

  it.each(["", "https://exemplo.com/app/620"])("recusa o link %j", async (steamUrl) => {
    const result = await quickAddGame({}, form({ steamUrl }));
    expect(result.fieldErrors?.steamUrl).toBeDefined();
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("cadastra sem categoria", async () => {
    expect((await quickAddGame({}, form({}, []))).ok).toBe(true);
    expect(await db.select().from(games)).toHaveLength(1);
    expect(await db.select().from(categoryGames)).toHaveLength(0);
  });

  it("recusa categoria que não é da edição ativa", async () => {
    const result = await quickAddGame({}, form({}, [999_999]));
    expect(result.fieldErrors?.categoryIds).toBeDefined();
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("ignora id: só cria, sem alterar outro jogo", async () => {
    const [old] = await db
      .insert(games)
      .values({ name: "Antigo", imageUrl: "https://exemplo.com/a.png" })
      .returning({ id: games.id });

    expect((await quickAddGame({}, form({ id: String(old.id) }))).ok).toBe(true);

    const rows = await db.select().from(games);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.id === old.id)?.name).toBe("Antigo");
  });
});

describe("jogo sem categoria", () => {
  async function addGame(chosen = categoryIds): Promise<number> {
    await quickAddGame({}, form({}, chosen));
    const [game] = await db.select({ id: games.id }).from(games);
    return game.id;
  }

  it("saveGame cria sem categoria", async () => {
    await saveGame({}, form({}, []));
    expect(await db.select().from(games)).toHaveLength(1);
    expect(await db.select().from(categoryGames)).toHaveLength(0);
  });

  it("saveGame desmarca todas as categorias de um jogo", async () => {
    const id = await addGame();
    await saveGame({}, form({ id: String(id) }, []));
    expect(await db.select().from(categoryGames)).toHaveLength(0);
  });

  it("setGameCategories aceita lista vazia e preserva outras edições", async () => {
    const id = await addGame();
    const [other] = await db
      .insert(editions)
      .values({ name: "Antiga", year: 2025 })
      .returning({ id: editions.id });
    const [oldCategory] = await db
      .insert(categories)
      .values({ editionId: other.id, slug: "velha", name: "velha" })
      .returning({ id: categories.id });
    await db.insert(categoryGames).values({ categoryId: oldCategory.id, gameId: id });

    expect(await setGameCategories(id, [])).toEqual({ ok: true, data: null });
    const links = await db.select().from(categoryGames);
    expect(links.map((link) => link.categoryId)).toEqual([oldCategory.id]);

    await db.delete(editions).where(eq(editions.id, other.id));
  });

  it("removeGameFromCategory remove a última categoria", async () => {
    const id = await addGame([categoryIds[0]]);
    expect(await removeGameFromCategory(categoryIds[0], id)).toEqual({
      ok: true,
      data: null,
    });
    expect(await db.select().from(categoryGames)).toHaveLength(0);
    expect(await db.select().from(games)).toHaveLength(1);
  });
});

describe("lookupSteamGame", () => {
  it("devolve nome e capa", async () => {
    expect(await lookupSteamGame(LINK)).toEqual({
      ok: true,
      data: { appId: 620, name: "Portal 2", coverUrl: COVER, duplicate: null },
    });
    expect(mocks.fetchSteamApp).toHaveBeenCalledWith(620);
  });

  it("usa a capa informada pela Steam", async () => {
    const header =
      "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/abc/header.jpg?t=1";
    mocks.fetchSteamApp.mockResolvedValue({
      name: "Portal 2",
      headerImage: header,
    });
    expect(await lookupSteamGame(LINK)).toMatchObject({
      data: { coverUrl: header },
    });
    await quickAddGame({}, form());
    const [row] = await db.select().from(games);
    expect(row.imageUrl).toBe(header);
  });

  it("aponta o duplicado sem consultar a Steam", async () => {
    await quickAddGame({}, form());
    mocks.fetchSteamApp.mockClear();
    const result = await lookupSteamGame(LINK);
    expect(result).toMatchObject({
      ok: true,
      data: { duplicate: { name: "Portal 2" } },
    });
    expect(mocks.fetchSteamApp).not.toHaveBeenCalled();
  });

  it("devolve name null quando a Steam falha", async () => {
    mocks.fetchSteamApp.mockResolvedValue({ name: null, headerImage: null });
    expect(await lookupSteamGame(LINK)).toMatchObject({
      ok: true,
      data: { name: null },
    });
  });

  it("recusa link inválido", async () => {
    expect(await lookupSteamGame("https://exemplo.com")).toMatchObject({
      error: "invalid",
    });
    expect(mocks.fetchSteamApp).not.toHaveBeenCalled();
  });
});
