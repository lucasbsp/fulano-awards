import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, editions } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { reorderCategories } from "./categories";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/server", () => ({ connection: async () => {} }));

let db: Db;
let editionId = 0;
let otherId = 0;
let ids: number[] = [];

beforeAll(async () => {
  db = await createTestDb();
  const [edition, other] = await db
    .insert(editions)
    .values([
      { name: "Ativa", year: 2026, isActive: true },
      { name: "Antiga", year: 2025 },
    ])
    .returning({ id: editions.id });
  editionId = edition.id;
  const [outside] = await db
    .insert(categories)
    .values({ editionId: other.id, slug: "fora", name: "Fora" })
    .returning({ id: categories.id });
  otherId = outside.id;
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(categories).where(eq(categories.editionId, editionId));
  const rows = await db
    .insert(categories)
    .values(["a", "b", "c"].map((slug, sortOrder) => ({ editionId, slug, name: slug, sortOrder })))
    .returning({ id: categories.id });
  ids = rows.map((row) => row.id);
});

async function storedOrder() {
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.editionId, editionId))
    .orderBy(asc(categories.sortOrder), asc(categories.id));
  return rows.map((row) => row.id);
}

describe("reorderCategories", () => {
  it("grava a nova ordem", async () => {
    const [a, b, c] = ids;
    expect(await reorderCategories([c, a, b])).toEqual({ ok: true, data: null });
    expect(await storedOrder()).toEqual([c, a, b]);
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/categorias");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it.each([
    ["falta uma categoria", () => [ids[1], ids[0]]],
    ["há uma de outra edição", () => [ids[2], ids[1], otherId]],
    ["sobra uma", () => [ids[2], ids[1], ids[0], otherId]],
  ])("recusa sem mudar nada quando %s", async (_label, wanted) => {
    expect(await reorderCategories(wanted())).toEqual({
      ok: false,
      error: "conflict",
      message: "A lista mudou. Recarregue a página.",
    });
    expect(await storedOrder()).toEqual(ids);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("recusa ids repetidos", async () => {
    expect(await reorderCategories([ids[0], ids[0], ids[1]])).toMatchObject({ error: "invalid" });
    expect(await storedOrder()).toEqual(ids);
  });

  it("não grava sem permissão", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(reorderCategories([...ids].reverse())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await storedOrder()).toEqual(ids);
  });
});
