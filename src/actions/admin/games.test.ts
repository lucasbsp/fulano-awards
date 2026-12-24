import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, categoryGames, editions, gameLinks, games } from "@/db/schema";
import type { StoreSuggestion } from "@/lib/store-lookup";
import type { SteamApp } from "@/lib/steam-store";
import { createTestDb } from "@/test/db";
import {
  lookupGameLink,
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
  readStoreLink: vi.fn<(link: unknown) => Promise<StoreSuggestion>>(),
  saveImage: vi.fn<() => Promise<string>>(),
  deleteStoredImage: vi.fn<(url: string | null | undefined) => Promise<void>>(),
}));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/steam-store", () => ({ fetchSteamApp: mocks.fetchSteamApp }));
vi.mock("@/lib/store-lookup", () => ({ readStoreLink: mocks.readStoreLink }));
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  saveImage: mocks.saveImage,
  deleteStoredImage: mocks.deleteStoredImage,
}));
vi.mock("next/cache", () => ({
  refresh: vi.fn(),
  revalidatePath: mocks.revalidatePath,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));

const LINK = "https://store.steampowered.com/app/620/Portal_2/";
const COVER = "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg";
const GOG = "https://www.gog.com/en/game/portal_2";
const UPLOADED = "/uploads/covers/novo.png";

let db: Db;
let categoryIds: number[] = [];
const realFetch = globalThis.fetch;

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
  globalThis.fetch = realFetch;
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  // Salvar um jogo nunca pode acessar a rede: qualquer fetch derruba o teste.
  globalThis.fetch = (() => {
    throw new Error("rede proibida nos testes");
  }) as typeof fetch;
  mocks.fetchSteamApp.mockResolvedValue({
    name: "Portal 2",
    headerImage: null,
  });
  mocks.readStoreLink.mockResolvedValue({
    status: "manual",
    name: null,
    coverUrl: null,
    coverStyle: "wide",
    finalUrl: null,
    externalId: null,
  });
  mocks.saveImage.mockResolvedValue(UPLOADED);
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

/** Formulário no formato novo: `linkUrl` repetido, sem o campo antigo steamUrl. */
function linksForm(
  linkUrls: string[],
  values: Record<string, string> = {},
  chosen: number[] = [],
): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries({ name: "Portal 2", ...values })) data.append(key, value);
  for (const url of linkUrls) data.append("linkUrl", url);
  for (const id of chosen) data.append("categoryIds", String(id));
  return data;
}

const png = () => new File([new Uint8Array([1, 2, 3])], "capa.png", { type: "image/png" });

async function linksOf(gameId: number) {
  return db
    .select({ store: gameLinks.store, url: gameLinks.url, sortOrder: gameLinks.sortOrder })
    .from(gameLinks)
    .where(eq(gameLinks.gameId, gameId))
    .orderBy(asc(gameLinks.sortOrder));
}

const dupMessage = (name: string) => `Este link já está no jogo "${name}".`;

describe("quickAddGame", () => {
  it("cadastra com appId, capa da CDN e categorias, sem acessar a rede", async () => {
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
      coverStyle: "wide",
    });
    expect(await linksOf(game.id)).toEqual([
      { store: "steam", url: "https://store.steampowered.com/app/620/", sortOrder: 0 },
    ]);
    const links = await db.select().from(categoryGames).where(eq(categoryGames.gameId, game.id));
    expect(links.map((link) => link.categoryId).sort()).toEqual([...categoryIds].sort());
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/jogos");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin", "layout");
    expect(mocks.fetchSteamApp).not.toHaveBeenCalled();
    expect(mocks.readStoreLink).not.toHaveBeenCalled();
  });

  it("recusa jogo duplicado (mesma loja e identificador)", async () => {
    await quickAddGame({}, form());
    const message = dupMessage("Portal 2");
    expect(await quickAddGame({}, form({ name: "Outro" }))).toEqual({
      fieldErrors: { "link-0": message, steamUrl: message },
    });
    expect(await db.select().from(games)).toHaveLength(1);
  });

  it.each(["", "isso não é um link"])("recusa o link %j", async (steamUrl) => {
    const result = await quickAddGame({}, form({ steamUrl }));
    expect(result.fieldErrors?.["link-0"]).toBeDefined();
    expect(result.fieldErrors?.steamUrl).toBeDefined();
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("aceita link de qualquer loja, com capa enviada", async () => {
    const data = linksForm([GOG], {}, categoryIds);
    data.append("cover", png());
    expect((await quickAddGame({}, data)).ok).toBe(true);
    const [game] = await db.select().from(games);
    expect(game).toMatchObject({ imageUrl: UPLOADED, steamAppId: null, steamUrl: null });
    expect(await linksOf(game.id)).toEqual([{ store: "gog", url: GOG, sortOrder: 0 }]);
    const [link] = await db.select().from(gameLinks);
    expect(link.externalId).toBe("portal_2");
  });

  it("exige pelo menos um link", async () => {
    const result = await quickAddGame({}, linksForm([]));
    expect(result.fieldErrors?.["link-0"]).toBeDefined();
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

describe("saveGame: links", () => {
  it("o link principal vai para a posição 0 e os demais mantêm a ordem", async () => {
    const itch = "https://autor.itch.io/portal";
    await saveGame({}, linksForm([LINK, GOG, itch], { primaryLink: "1" }));
    const [game] = await db.select().from(games);
    expect(await linksOf(game.id)).toEqual([
      { store: "gog", url: GOG, sortOrder: 0 },
      { store: "steam", url: "https://store.steampowered.com/app/620/", sortOrder: 1 },
      { store: "itch", url: itch, sortOrder: 2 },
    ]);
    // Colunas antigas: o link Steam do jogo.
    expect(game).toMatchObject({ steamAppId: 620, steamUrl: "https://store.steampowered.com/app/620/" });
  });

  it("linhas vazias são descartadas, mas os erros usam a posição da linha", async () => {
    const result = await saveGame({}, linksForm(["", "isso não é um link", GOG]));
    expect(Object.keys(result.fieldErrors ?? {})).toEqual(["link-1"]);
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("links repetidos no formulário: erro na segunda linha", async () => {
    const result = await saveGame(
      {},
      linksForm([LINK, "https://store.steampowered.com/app/620/", GOG]),
    );
    expect(result.fieldErrors).toEqual({ "link-1": "Este link está repetido." });
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("duplicata (loja + identificador) em outro jogo, mas não no próprio jogo", async () => {
    await saveGame({}, withCover(linksForm([GOG], { name: "Primeiro" })));
    const [first] = await db.select().from(games);

    const other = withCover(linksForm(["https://www.gog.com/en/game/portal_2?x=1"], { name: "Segundo" }));
    expect(await saveGame({}, other)).toEqual({ fieldErrors: { "link-0": dupMessage("Primeiro") } });
    expect(await db.select().from(games)).toHaveLength(1);

    // O próprio jogo pode salvar o mesmo link.
    const again = linksForm([GOG], { id: String(first.id), name: "Primeiro" });
    expect(await saveGame({}, again)).toBeUndefined(); // sem erro: só o redirect (mockado)
  });

  it("remover o link principal promove o próximo e renumera", async () => {
    await saveGame({}, linksForm([LINK, GOG]));
    const [game] = await db.select().from(games);
    // Sem erro: saveGame só redireciona (mockado) e não devolve nada.
    expect(await saveGame({}, linksForm([GOG], { id: String(game.id) }))).toBeUndefined();
    expect(await linksOf(game.id)).toEqual([{ store: "gog", url: GOG, sortOrder: 0 }]);
    // A coluna antiga da Steam também é limpa.
    const [row] = await db.select().from(games);
    expect(row).toMatchObject({ steamAppId: null, steamUrl: null });
  });

  it("jogo sem nenhum link é aceito com capa enviada", async () => {
    expect(await saveGame({}, withCover(linksForm([])))).toBeUndefined();
    const [game] = await db.select().from(games);
    expect(await linksOf(game.id)).toEqual([]);
  });

  it("UI antiga: editar pelo campo steamUrl preserva os links de outras lojas", async () => {
    await saveGame({}, linksForm([LINK, GOG]));
    const [game] = await db.select().from(games);
    expect(await saveGame({}, form({ id: String(game.id), name: "Portal 2 HD" }))).toBeUndefined();
    const links = await linksOf(game.id);
    expect(links.map((link) => link.store)).toEqual(["steam", "gog"]);
  });
});

function withCover(data: FormData): FormData {
  data.append("cover", png());
  return data;
}

describe("saveGame: compensação quando os links violam a unicidade", () => {
  /** Faz outro "usuário" gravar o link no instante entre a checagem e a gravação dos links. */
  function raceOnLinks(storeId: "gog", externalId: string, url: string) {
    const original = db.insert.bind(db);
    const spy = vi.spyOn(db, "insert").mockImplementation(((table: unknown) => {
      const builder = original(table as never) as unknown as {
        values: (...args: unknown[]) => Promise<unknown>;
      };
      if (table !== gameLinks) return builder;
      const realValues = builder.values.bind(builder);
      builder.values = async (...args: unknown[]) => {
        spy.mockRestore();
        const [other] = await db
          .insert(games)
          .values({ name: "Concorrente", imageUrl: "https://exemplo.com/c.png" })
          .returning({ id: games.id });
        await db.insert(gameLinks).values({ gameId: other.id, store: storeId, url, externalId });
        return realValues(...args);
      };
      return builder;
    }) as never);
  }

  it("jogo novo é apagado (e o arquivo enviado também)", async () => {
    raceOnLinks("gog", "portal_2", GOG);
    const result = await saveGame({}, withCover(linksForm([GOG])));
    expect(result.fieldErrors?.["link-0"]).toBe(dupMessage("Concorrente"));
    const rows = await db.select().from(games);
    expect(rows.map((row) => row.name)).toEqual(["Concorrente"]);
    expect(mocks.deleteStoredImage).toHaveBeenCalledWith(UPLOADED);
  });

  it("jogo editado volta aos dados e links anteriores", async () => {
    await saveGame({}, linksForm([LINK, "https://autor.itch.io/portal"], { name: "Original" }));
    const [game] = await db.select().from(games);
    raceOnLinks("gog", "portal_2", GOG);
    const result = await saveGame({}, linksForm([GOG], { id: String(game.id), name: "Editado" }));
    expect(result.fieldErrors?.["link-0"]).toBe(dupMessage("Concorrente"));

    const [restored] = await db.select().from(games).where(eq(games.id, game.id));
    expect(restored).toMatchObject({ name: "Original", steamAppId: 620 });
    expect((await linksOf(game.id)).map((link) => link.store)).toEqual(["steam", "itch"]);
  });
});

describe("saveGame: capa (sem rede)", () => {
  const STORE_COVER =
    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/abc/header.jpg?t=1";

  it("arquivo enviado", async () => {
    await saveGame({}, withCover(linksForm([GOG], { coverSource: "upload" })));
    expect((await db.select().from(games))[0].imageUrl).toBe(UPLOADED);
  });

  it("capa sugerida pela loja, com o formato escolhido", async () => {
    await saveGame(
      {},
      linksForm([LINK], { coverSource: "store", coverUrl: STORE_COVER, coverStyle: "icon" }),
    );
    expect((await db.select().from(games))[0]).toMatchObject({
      imageUrl: STORE_COVER,
      coverStyle: "icon",
    });
  });

  it("capa de loja com host inválido é recusada", async () => {
    const result = await saveGame(
      {},
      linksForm([LINK], { coverSource: "store", coverUrl: "https://exemplo.com/capa.jpg" }),
    );
    expect(result.fieldErrors?.cover).toBeDefined();
    expect(await db.select().from(games)).toHaveLength(0);
  });

  it("keep mantém a capa atual", async () => {
    await saveGame({}, withCover(linksForm([GOG])));
    const [game] = await db.select().from(games);
    mocks.deleteStoredImage.mockClear();
    await saveGame({}, linksForm([GOG], { id: String(game.id), coverSource: "keep" }));
    expect((await db.select().from(games))[0].imageUrl).toBe(UPLOADED);
    expect(mocks.deleteStoredImage).not.toHaveBeenCalled();
  });

  it("jogo da Steam sem outra capa usa a capa padrão da Steam", async () => {
    await saveGame({}, linksForm([LINK]));
    expect((await db.select().from(games))[0].imageUrl).toBe(COVER);
  });

  it("sem nenhuma capa: pede o envio", async () => {
    const result = await saveGame({}, linksForm([GOG]));
    expect(result.fieldErrors).toEqual({ cover: "Envie uma capa." });
    expect(await db.select().from(games)).toHaveLength(0);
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
    // Ao salvar, a capa vem do formulário (coverSource "store"): salvar não consulta a Steam.
    await quickAddGame({}, form({ coverSource: "store", coverUrl: header }));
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

describe("lookupGameLink", () => {
  const read = (partial: Partial<StoreSuggestion>): StoreSuggestion => ({
    status: "ok",
    name: "Portal 2",
    coverUrl: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/h.jpg",
    coverStyle: "wide",
    finalUrl: "https://store.steampowered.com/app/620/",
    externalId: "620",
    ...partial,
  });

  it("devolve a sugestão da loja", async () => {
    mocks.readStoreLink.mockResolvedValue(read({}));
    expect(await lookupGameLink(LINK)).toEqual({
      ok: true,
      data: {
        store: "steam",
        storeName: "Steam",
        url: "https://store.steampowered.com/app/620/",
        externalId: "620",
        automatic: true,
        suggestion: {
          name: "Portal 2",
          coverUrl: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/h.jpg",
          coverStyle: "wide",
        },
        notice: null,
        duplicate: null,
        sameName: null,
      },
    });
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/jogos");
  });

  it("falha da leitura vira aviso, nunca erro", async () => {
    mocks.readStoreLink.mockResolvedValue(
      read({ status: "unavailable", name: null, coverUrl: null, finalUrl: null, externalId: null }),
    );
    expect(await lookupGameLink(LINK)).toMatchObject({
      ok: true,
      data: { suggestion: null, notice: "unavailable", url: "https://store.steampowered.com/app/620/" },
    });
  });

  it("leitura parcial traz o que veio e o aviso partial", async () => {
    mocks.readStoreLink.mockResolvedValue(read({ status: "partial", coverUrl: null }));
    expect(await lookupGameLink(LINK)).toMatchObject({
      ok: true,
      data: { suggestion: { name: "Portal 2", coverUrl: null }, notice: "partial" },
    });
  });

  it("link de loja fora do padrão: aceito como manual, sem acessar a rede", async () => {
    expect(await lookupGameLink("https://www.gog.com/en/algo-diferente")).toMatchObject({
      ok: true,
      data: { store: "gog", suggestion: null, notice: "unrecognized", automatic: false },
    });
    expect(mocks.readStoreLink).not.toHaveBeenCalled();
  });

  it("loja manual: não acessa a rede", async () => {
    expect(await lookupGameLink("https://autor.itch.io/jogo")).toMatchObject({
      ok: true,
      data: { store: "itch", notice: "manual_store", suggestion: null },
    });
    expect(await lookupGameLink("https://exemplo.com/jogo")).toMatchObject({
      ok: true,
      data: { store: "other", notice: "manual_store" },
    });
    expect(mocks.readStoreLink).not.toHaveBeenCalled();
  });

  it.each(["", "não é link", "ftp://exemplo.com/a", "https://u:p@exemplo.com/"])(
    "link inválido %j: ok false",
    async (url) => {
      expect(await lookupGameLink(url)).toMatchObject({ ok: false, error: "invalid" });
      expect(mocks.readStoreLink).not.toHaveBeenCalled();
    },
  );

  it("duplicata: aponta o jogo e não consulta a loja", async () => {
    await quickAddGame({}, form());
    const [game] = await db.select().from(games);
    expect(await lookupGameLink(LINK)).toMatchObject({
      ok: true,
      data: { duplicate: { id: game.id, name: "Portal 2" }, suggestion: null },
    });
    expect(mocks.readStoreLink).not.toHaveBeenCalled();
    // Ao editar o próprio jogo, o link dele não conta como duplicata.
    mocks.readStoreLink.mockResolvedValue(read({}));
    expect(await lookupGameLink(LINK, game.id)).toMatchObject({ ok: true, data: { duplicate: null } });
  });

  it("mesmo nome (sem acento e caixa) em outro jogo vira só um aviso", async () => {
    await db.insert(games).values({ name: "PORTAL 2", imageUrl: "https://exemplo.com/a.png" });
    mocks.readStoreLink.mockResolvedValue(read({ name: "portal 2" }));
    const result = await lookupGameLink(LINK);
    expect(result).toMatchObject({ ok: true, data: { duplicate: null, sameName: { name: "PORTAL 2" } } });
  });
});
