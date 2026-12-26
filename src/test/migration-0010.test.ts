// Migration 0010 (lojas dos jogos): restrições da tabela game_links e cópia dos links Steam.
import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { GAME_LINK_STORES, gameLinks, games } from "@/db/schema";
import { STORE_IDS } from "@/lib/stores";
import { createTestDb } from "./db";

const statements = readFileSync("drizzle/0010_lojas_dos_jogos.sql", "utf8")
  .split("--> statement-breakpoint")
  .map((part) => part.trim())
  .filter(Boolean);
const copyStatement = statements.find((part) => part.startsWith("INSERT INTO"))!;

let db: Db;
// Aplica todas as migrations num banco em memória: perto do limite padrão de 10 s em máquinas lentas.
beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

async function newGame(steamAppId: number | null = null) {
  const [game] = await db
    .insert(games)
    .values({
      name: `Jogo ${Math.random()}`,
      imageUrl: "https://example.com/x.jpg",
      steamAppId,
      steamUrl: steamAppId ? `https://store.steampowered.com/app/${steamAppId}/` : null,
    })
    .returning({ id: games.id });
  return game.id;
}

function addLink(gameId: number, store: string, url: string, externalId: string | null) {
  return db.insert(gameLinks).values({ gameId, store: store as never, url, externalId });
}

describe("migration 0010", () => {
  it("a lista de lojas do schema é igual a STORE_IDS", () => {
    expect([...GAME_LINK_STORES]).toEqual([...STORE_IDS]);
  });

  it("a migration contém a cópia dos links Steam no fim", () => {
    expect(statements.at(-1)).toBe(copyStatement);
  });

  it("copia os links Steam com URL canônica e é idempotente", async () => {
    const a = await newGame(1245620);
    const b = await newGame(620);
    const c = await newGame(null);
    await db.execute(sql.raw(copyStatement));
    await db.execute(sql.raw(copyStatement));
    const rows = await db.select().from(gameLinks).where(eq(gameLinks.store, "steam"));
    const byGame = new Map(rows.map((row) => [row.gameId, row]));
    expect(byGame.get(a)).toMatchObject({
      url: "https://store.steampowered.com/app/1245620/",
      externalId: "1245620",
      sortOrder: 0,
    });
    expect(byGame.get(b)?.url).toBe("https://store.steampowered.com/app/620/");
    expect(byGame.has(c)).toBe(false);
    expect(rows.filter((row) => row.gameId === a)).toHaveLength(1);
  });

  it("aceita cada loja do registro e recusa loja desconhecida", async () => {
    const id = await newGame();
    for (const store of STORE_IDS) {
      await addLink(id, store, `https://example.com/${store}`, null);
    }
    await expect(addLink(id, "foo", "https://example.com/foo", null)).rejects.toThrow();
  });

  it("recusa url que não começa com https://", async () => {
    const id = await newGame();
    await expect(addLink(id, "other", "http://example.com/a", null)).rejects.toThrow();
  });

  it("apaga os links junto com o jogo (ON DELETE CASCADE)", async () => {
    const id = await newGame();
    await addLink(id, "gog", "https://www.gog.com/en/game/cascade_test", "cascade_test");
    await db.delete(games).where(eq(games.id, id));
    expect(await db.select().from(gameLinks).where(eq(gameLinks.gameId, id))).toHaveLength(0);
  });

  it("UNIQUE (store, external_id): duplicata recusada; nulos não colidem", async () => {
    const a = await newGame();
    const b = await newGame();
    await addLink(a, "gog", "https://www.gog.com/en/game/dup_test", "dup_test");
    await expect(addLink(b, "gog", "https://www.gog.com/en/game/dup_test?x=1", "dup_test")).rejects.toThrow();
    await addLink(a, "itch", "https://a.itch.io/um", null);
    await addLink(b, "itch", "https://b.itch.io/dois", null);
  });

  it("UNIQUE (game_id, url) recusa o mesmo link duas vezes no jogo", async () => {
    const id = await newGame();
    await addLink(id, "other", "https://example.com/mesmo", null);
    await expect(addLink(id, "other", "https://example.com/mesmo", null)).rejects.toThrow();
  });

  it("cover_style recusa valor inválido e tem 'wide' por padrão", async () => {
    const id = await newGame();
    const [row] = await db.select({ coverStyle: games.coverStyle }).from(games).where(eq(games.id, id));
    expect(row.coverStyle).toBe("wide");
    await expect(
      db.update(games).set({ coverStyle: "round" as never }).where(eq(games.id, id)),
    ).rejects.toThrow();
  });
});
