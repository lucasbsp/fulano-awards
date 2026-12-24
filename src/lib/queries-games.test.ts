import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import {
  categories,
  categoryGames,
  editions,
  gameLinks,
  games,
} from "@/db/schema";
import { createTestDb } from "@/test/db";
import { getActiveCatalog, getGame, listGames } from "./queries";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

let db: Db;
const ids: Record<string, number> = {};

beforeAll(async () => {
  db = await createTestDb();
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026, isActive: true, votingStatus: "open" })
    .returning({ id: editions.id });
  const [category] = await db
    .insert(categories)
    .values({ editionId: edition.id, slug: "jogo-do-ano", name: "Jogo do Ano" })
    .returning({ id: categories.id });

  const make = async (key: string, values: Partial<typeof games.$inferInsert> = {}) => {
    const [game] = await db
      .insert(games)
      .values({ name: key, imageUrl: "https://example.com/capa.jpg", ...values })
      .returning({ id: games.id });
    ids[key] = game.id;
    await db.insert(categoryGames).values({ categoryId: category.id, gameId: game.id });
  };

  // Vários links: o principal é o de menor sort_order (não o primeiro inserido).
  await make("Multi", { coverStyle: "icon" });
  await db.insert(gameLinks).values([
    { gameId: ids.Multi, store: "gog", url: "https://www.gog.com/en/game/b", externalId: "b", sortOrder: 2 },
    { gameId: ids.Multi, store: "epic", url: "https://store.epicgames.com/p/x", sortOrder: 1 },
  ]);
  // Só o steam_url antigo: rede de segurança.
  await make("Antigo", { steamUrl: "https://store.steampowered.com/app/620/" });
  // Link com endereço inseguro gravado: o jogo fica sem link.
  await make("Inseguro", { steamUrl: "https://store.steampowered.com/app/10/" });
  await db.insert(gameLinks).values({
    gameId: ids.Inseguro,
    store: "other",
    url: "https://usuario:senha@example.com/", // usuário e senha: não passa em safeHttpsUrl
  });
  // Imagem com endereço não https.
  await make("ImagemRuim", { imageUrl: "http://example.com/capa.jpg" });
  await make("SemLink");
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

async function nominee(name: string) {
  const catalog = await getActiveCatalog();
  const found = catalog?.categories[0].nominees.find((item) => item.name === name);
  if (!found) throw new Error(`jogo ${name} não encontrado`);
  return found;
}

describe("getActiveCatalog: links e capas", () => {
  it("o link principal é o de menor sort_order e traz coverStyle", async () => {
    expect(await nominee("Multi")).toMatchObject({
      link: { store: "epic", url: "https://store.epicgames.com/p/x" },
      coverStyle: "icon",
    });
  });

  it("sem linhas em game_links, o steam_url antigo vale como link Steam", async () => {
    expect((await nominee("Antigo")).link).toEqual({
      store: "steam",
      url: "https://store.steampowered.com/app/620/",
    });
  });

  it("link gravado que não é https seguro vira null (sem recorrer ao steam_url)", async () => {
    expect((await nominee("Inseguro")).link).toBeNull();
  });

  it("jogo sem nenhum link fica com link null e coverStyle wide", async () => {
    expect(await nominee("SemLink")).toMatchObject({ link: null, coverStyle: "wide" });
  });

  it("imagem que não é https passa por safeImageSrc", async () => {
    expect((await nominee("ImagemRuim")).imageUrl).toBe("");
    expect((await nominee("SemLink")).imageUrl).toBe("https://example.com/capa.jpg");
  });
});

describe("listGames e getGame", () => {
  it("listGames traz coverStyle e imagem segura, sem steamUrl", async () => {
    const list = await listGames();
    const multi = list.find((game) => game.name === "Multi");
    expect(multi).toMatchObject({ coverStyle: "icon" });
    expect(multi).not.toHaveProperty("steamUrl");
    expect(list.find((game) => game.name === "ImagemRuim")?.imageUrl).toBe("");
  });

  it("getGame devolve os links em ordem, coverStyle e steamUrl derivado", async () => {
    const multi = await getGame(ids.Multi);
    expect(multi?.links.map((link) => link.store)).toEqual(["epic", "gog"]);
    expect(multi?.coverStyle).toBe("icon");
    expect(multi?.steamUrl).toBeNull();

    const antigo = await getGame(ids.Antigo);
    expect(antigo?.links).toEqual([{ store: "steam", url: "https://store.steampowered.com/app/620/" }]);
    expect(antigo?.steamUrl).toBe("https://store.steampowered.com/app/620/");
  });
});
