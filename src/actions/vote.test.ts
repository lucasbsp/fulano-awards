import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, getDb, type Db } from "@/db";
import { categories, categoryGames, editions, games, users, votes } from "@/db/schema";
import { castVote, removeVote } from "./vote";

// A sessão é a única coisa simulada: o banco é um PGlite em memória, com as migrations reais.
const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("@/lib/dal", () => ({
  getViewer: async () => (session.userId ? { id: session.userId } : null),
}));

let db: Db;
const ids = { edition: 0, category: 0, gameA: 0, gameB: 0, outsider: 0 };

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("PGLITE_DATA_DIR", "memory://");
  db = await getDb();
  await migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" });

  await db.insert(users).values({ id: "user-1", email: "pessoa@example.com" });
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026, isActive: true })
    .returning({ id: editions.id });
  const [category] = await db
    .insert(categories)
    .values({ editionId: edition.id, slug: "jogo-do-ano", name: "Jogo do Ano" })
    .returning({ id: categories.id });
  const created = await db
    .insert(games)
    .values(["A", "B", "Fora"].map((name) => ({ name, imageUrl: "/capa.png" })))
    .returning({ id: games.id });
  Object.assign(ids, {
    edition: edition.id,
    category: category.id,
    gameA: created[0].id,
    gameB: created[1].id,
    outsider: created[2].id,
  });
  await db.insert(categoryGames).values([
    { categoryId: category.id, gameId: ids.gameA },
    { categoryId: category.id, gameId: ids.gameB },
  ]);
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

async function setEdition(values: Partial<typeof editions.$inferInsert>) {
  await db.update(editions).set(values).where(eq(editions.id, ids.edition));
}

beforeEach(async () => {
  session.userId = "user-1";
  await db.delete(votes);
  await setEdition({ votingStatus: "open", isActive: true, opensAt: null, closesAt: null });
});

const vote = (gameId: number) => castVote({ categoryId: ids.category, gameId });

describe("castVote", () => {
  it("grava um voto e a troca mantém uma única linha", async () => {
    expect(await vote(ids.gameA)).toEqual({ ok: true, data: null });
    expect(await vote(ids.gameB)).toEqual({ ok: true, data: null });

    const rows = await db.select().from(votes);
    expect(rows).toHaveLength(1);
    expect(rows[0].gameId).toBe(ids.gameB);
  });

  it("pede login sem sessão", async () => {
    session.userId = null;
    expect(await vote(ids.gameA)).toMatchObject({ ok: false, error: "unauthenticated" });
  });

  it("trata sessão de usuário apagado (FK 23503) como sem login", async () => {
    session.userId = "usuario-que-nao-existe";
    expect(await vote(ids.gameA)).toMatchObject({ ok: false, error: "unauthenticated" });
  });

  it("recusa jogo não indicado e entrada inválida", async () => {
    expect(await vote(ids.outsider)).toMatchObject({ ok: false, error: "invalid" });
    expect(await vote(-1)).toMatchObject({ ok: false, error: "invalid" });
    expect(await db.select().from(votes)).toHaveLength(0);
  });

  it.each(["draft", "closed"] as const)("recusa com a votação em %s", async (votingStatus) => {
    await setEdition({ votingStatus });
    expect(await vote(ids.gameA)).toMatchObject({ ok: false, error: "voting_closed" });
    expect(await db.select().from(votes)).toHaveLength(0);
  });

  it("recusa depois do prazo, mesmo com o status gravado ainda aberto", async () => {
    await setEdition({ votingStatus: "open", opensAt: null, closesAt: new Date(Date.now() - 60_000) });
    expect(await vote(ids.gameA)).toMatchObject({ ok: false, error: "voting_closed" });
    expect(await db.select().from(votes)).toHaveLength(0);
  });

  it("aceita antes do prazo e quando a abertura agendada já chegou", async () => {
    await setEdition({ votingStatus: "open", opensAt: null, closesAt: new Date(Date.now() + 3_600_000) });
    expect(await vote(ids.gameA)).toEqual({ ok: true, data: null });
    await db.delete(votes);
    await setEdition({
      votingStatus: "draft",
      opensAt: new Date(Date.now() - 60_000),
      closesAt: null,
    });
    expect(await vote(ids.gameA)).toEqual({ ok: true, data: null });
    await setEdition({ opensAt: new Date(Date.now() + 3_600_000) });
    expect(await vote(ids.gameB)).toMatchObject({ ok: false, error: "voting_closed" });
  });

  it("recusa em edição inativa", async () => {
    await setEdition({ isActive: false });
    expect(await vote(ids.gameA)).toMatchObject({ ok: false, error: "voting_closed" });
  });

  it("apagar o indicado apaga só os votos dele", async () => {
    await vote(ids.gameA);
    await db.insert(users).values({ id: "user-2", email: "outra@example.com" });
    session.userId = "user-2";
    await vote(ids.gameB);

    await db
      .delete(categoryGames)
      .where(
        and(eq(categoryGames.categoryId, ids.category), eq(categoryGames.gameId, ids.gameB)),
      );

    expect((await db.select().from(votes)).map((row) => row.userId)).toEqual(["user-1"]);
  });
});

describe("removeVote", () => {
  const remove = (categoryId = ids.category) => removeVote({ categoryId });

  it("apaga só o voto da própria pessoa naquela categoria", async () => {
    const [other] = await db
      .insert(categories)
      .values({ editionId: ids.edition, slug: "outra", name: "Outra" })
      .returning({ id: categories.id });
    await db.insert(categoryGames).values({ categoryId: other.id, gameId: ids.gameA });
    await db
      .insert(users)
      .values({ id: "user-3", email: "terceira@example.com" })
      .onConflictDoNothing();

    await vote(ids.gameA);
    await castVote({ categoryId: other.id, gameId: ids.gameA });
    session.userId = "user-3";
    // gameA: um teste anterior tira o gameB dos indicados.
    await vote(ids.gameA);

    session.userId = "user-1";
    expect(await remove()).toEqual({ ok: true, data: null });

    const rows = await db.select().from(votes);
    expect(rows.map((row) => `${row.userId}:${row.categoryId}`).sort()).toEqual([
      `user-1:${other.id}`,
      `user-3:${ids.category}`,
    ]);

    await db.delete(categories).where(eq(categories.id, other.id));
  });

  it("sem voto, responde ok", async () => {
    expect(await remove()).toEqual({ ok: true, data: null });
  });

  it("pede login sem sessão e mantém o voto", async () => {
    await vote(ids.gameA);
    session.userId = null;
    expect(await remove()).toMatchObject({ ok: false, error: "unauthenticated" });
    expect(await db.select().from(votes)).toHaveLength(1);
  });

  it.each([{ votingStatus: "draft" }, { votingStatus: "closed" }, { isActive: false }] as const)(
    "recusa com a votação fechada (%o)",
    async (values) => {
      await vote(ids.gameA);
      await setEdition(values);
      expect(await remove()).toMatchObject({ ok: false, error: "voting_closed" });
      expect(await db.select().from(votes)).toHaveLength(1);
    },
  );

  it("recusa a retirada depois do prazo", async () => {
    await vote(ids.gameA);
    await setEdition({ votingStatus: "open", opensAt: null, closesAt: new Date(Date.now() - 60_000) });
    expect(await remove()).toMatchObject({ ok: false, error: "voting_closed" });
    expect(await db.select().from(votes)).toHaveLength(1);
  });

  it("recusa entrada inválida e categoria que não existe", async () => {
    await vote(ids.gameA);
    expect(await remove(-1)).toMatchObject({ ok: false, error: "invalid" });
    expect(await remove(999_999)).toMatchObject({ ok: false, error: "invalid" });
    expect(await db.select().from(votes)).toHaveLength(1);
  });
});
