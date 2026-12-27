import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, categoryGames, editions, games, users, votes } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { getResultsAsAdmin, getResultsForViewer } from "./queries";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

let db: Db;
let editionId = 0;

beforeAll(async () => {
  db = await createTestDb();
  await db.insert(users).values({ id: "u1", email: "u1@example.com" });
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026, isActive: true })
    .returning({ id: editions.id });
  editionId = edition.id;
  const [category] = await db
    .insert(categories)
    .values({ editionId, slug: "jogo-do-ano", name: "Jogo do Ano" })
    .returning({ id: categories.id });
  const [game] = await db
    .insert(games)
    .values({ name: "Jogo A", imageUrl: "/capa.png" })
    .returning({ id: games.id });
  await db.insert(categoryGames).values({ categoryId: category.id, gameId: game.id });
  await db.insert(votes).values({ userId: "u1", categoryId: category.id, gameId: game.id });
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await db
    .update(editions)
    .set({ votingStatus: "closed", closesAt: null, hideResults: false, resultsAt: null })
    .where(eq(editions.id, editionId));
});

const hide = (resultsAt: Date | null) =>
  db.update(editions).set({ hideResults: true, resultsAt }).where(eq(editions.id, editionId));

describe("getResultsForViewer", () => {
  it("público: o visitante recebe as contagens", async () => {
    const result = await getResultsForViewer(false);
    expect(result).toMatchObject({ locked: false });
    if (!result || result.locked) throw new Error("esperava resultados");
    expect(result.edition.resultsPublic).toBe(true);
    expect(result.categories[0].totalVotes).toBe(1);
    expect(result.categories[0].rows[0]).toMatchObject({ name: "Jogo A", votes: 1, isWinner: true });
  });

  it("ocultos sem data: o visitante não recebe contagens e a consulta de votos nem roda", async () => {
    await hide(null);
    const select = vi.spyOn(db, "select");
    const result = await getResultsForViewer(false);

    expect(result).toMatchObject({ locked: true, reason: "hidden" });
    expect(result).not.toHaveProperty("categories");
    expect(JSON.stringify(result)).not.toContain("Jogo A");
    // Só a edição (getActiveEdition) e a revelação ao vivo. Categorias e votos não foram lidos.
    expect(select).toHaveBeenCalledTimes(2);
  });

  it("ocultos com data futura: reason scheduled, também sem consultar votos", async () => {
    await hide(new Date(Date.now() + 3_600_000));
    const select = vi.spyOn(db, "select");
    const result = await getResultsForViewer(false);

    expect(result).toMatchObject({ locked: true, reason: "scheduled" });
    if (!result?.locked) throw new Error("esperava bloqueio");
    expect(result.edition.resultsAt).not.toBeNull();
    expect(select).toHaveBeenCalledTimes(2);
  });

  it("votação não encerrada: reason not-closed", async () => {
    for (const votingStatus of ["draft", "open"] as const) {
      await db.update(editions).set({ votingStatus }).where(eq(editions.id, editionId));
      const select = vi.spyOn(db, "select");
      expect(await getResultsForViewer(false)).toMatchObject({ locked: true, reason: "not-closed" });
      expect(select).toHaveBeenCalledTimes(1);
      select.mockRestore();
    }
  });

  it("o admin sempre recebe, com resultados ocultos ou a votação aberta", async () => {
    await hide(null);
    const hidden = await getResultsForViewer(true);
    expect(hidden).toMatchObject({ locked: false });
    if (!hidden || hidden.locked) throw new Error("esperava resultados");
    expect(hidden.categories[0].totalVotes).toBe(1);

    await db.update(editions).set({ votingStatus: "open" }).where(eq(editions.id, editionId));
    expect(await getResultsForViewer(true)).toMatchObject({ locked: false });
  });

  it("a visão do painel (admin) devolve contagens mesmo com resultados ocultos", async () => {
    await hide(null);
    const result = await getResultsAsAdmin();
    expect(result?.categories[0].totalVotes).toBe(1);
    expect(result?.edition.resultsPublic).toBe(false);
  });

  it("sem edição ativa devolve null", async () => {
    await db.update(editions).set({ isActive: false }).where(eq(editions.id, editionId));
    expect(await getResultsForViewer(false)).toBeNull();
    expect(await getResultsAsAdmin()).toBeNull();
    await db.update(editions).set({ isActive: true }).where(eq(editions.id, editionId));
  });

  it("a virada na data libera os resultados sem nenhuma escrita", async () => {
    await hide(new Date(Date.now() + 1500));
    expect(await getResultsForViewer(false)).toMatchObject({ locked: true, reason: "scheduled" });

    await new Promise((resolve) => setTimeout(resolve, 1800));
    const update = vi.spyOn(db, "update");
    const insert = vi.spyOn(db, "insert");
    const result = await getResultsForViewer(false);
    expect(result).toMatchObject({ locked: false });
    expect(update).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});
