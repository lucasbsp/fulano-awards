import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, categoryGames, editions, games, users, votes } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { getCeremonyAsAdmin } from "./queries";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

let db: Db;
let editionId = 0;
let ids: number[] = [];

beforeAll(async () => {
  db = await createTestDb();
  await db.insert(users).values({ id: "u1", email: "u1@example.com" });
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026, isActive: true })
    .returning({ id: editions.id });
  editionId = edition.id;
  const rows = await db
    .insert(categories)
    .values(["um", "dois", "vazia"].map((slug, sortOrder) => ({ editionId, slug, name: slug, sortOrder })))
    .returning({ id: categories.id });
  ids = rows.map((row) => row.id);
  const [game] = await db
    .insert(games)
    .values({ name: "Jogo A", imageUrl: "/capa.png" })
    .returning({ id: games.id });
  await db.insert(categoryGames).values(ids.map((categoryId) => ({ categoryId, gameId: game.id })));
  await db
    .insert(votes)
    .values(ids.slice(0, 2).map((categoryId) => ({ userId: "u1", categoryId, gameId: game.id })));
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  await db
    .update(editions)
    .set({ votingStatus: "closed", isActive: true, closesAt: null, hideResults: true, ceremonyOrder: null })
    .where(eq(editions.id, editionId));
});

const set = (values: Partial<typeof editions.$inferInsert>) =>
  db.update(editions).set(values).where(eq(editions.id, editionId));

describe("getCeremonyAsAdmin", () => {
  it("funciona com resultados ocultos e pula a categoria sem voto", async () => {
    const result = await getCeremonyAsAdmin();
    expect(result?.categories.map((category) => category.name)).toEqual(["um", "dois"]);
    expect(result?.skipped).toEqual(["vazia"]);
    expect(result?.resultsPublic).toBe(false);
  });

  it("aplica a ordem salva", async () => {
    await set({ ceremonyOrder: [ids[1], ids[0]] });
    expect((await getCeremonyAsAdmin())?.categories.map((c) => c.name)).toEqual(["dois", "um"]);
  });

  it("encerrada pelo prazo conta como encerrada", async () => {
    await set({ votingStatus: "open", closesAt: new Date(Date.now() - 1000) });
    expect(await getCeremonyAsAdmin()).not.toBeNull();
  });

  it("null com votação aberta, em rascunho ou sem edição ativa", async () => {
    for (const values of [
      { votingStatus: "open" as const },
      { votingStatus: "draft" as const },
      { isActive: false },
    ]) {
      await set({ votingStatus: "closed", isActive: true, ...values });
      expect(await getCeremonyAsAdmin()).toBeNull();
    }
  });
});
