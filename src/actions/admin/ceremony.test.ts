import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { categories, editions } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { saveCeremonyOrder } from "./ceremony";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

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
  const rows = await db
    .insert(categories)
    .values(["a", "b", "c"].map((slug, sortOrder) => ({ editionId, slug, name: slug, sortOrder })))
    .returning({ id: categories.id });
  ids = rows.map((row) => row.id);
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.update(editions).set({ ceremonyOrder: null }).where(eq(editions.id, editionId));
});

async function stored() {
  const [row] = await db
    .select({ order: editions.ceremonyOrder })
    .from(editions)
    .where(eq(editions.id, editionId));
  return row.order;
}

describe("saveCeremonyOrder", () => {
  it("grava a ordem sem mexer na ordem da página", async () => {
    const [a, b, c] = ids;
    expect(await saveCeremonyOrder([c, a, b])).toEqual({ ok: true, data: null });
    expect(await stored()).toEqual([c, a, b]);
    const page = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.editionId, editionId))
      .orderBy(asc(categories.sortOrder));
    expect(page.map((row) => row.id)).toEqual(ids);
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/cerimonia");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("aceita só parte das categorias (as sem voto não vêm)", async () => {
    expect(await saveCeremonyOrder([ids[2], ids[0]])).toMatchObject({ ok: true });
    expect(await stored()).toEqual([ids[2], ids[0]]);
  });

  it("recusa categoria de outra edição e ids repetidos", async () => {
    expect(await saveCeremonyOrder([ids[0], otherId])).toMatchObject({ error: "conflict" });
    expect(await saveCeremonyOrder([ids[0], ids[0]])).toMatchObject({ error: "invalid" });
    expect(await stored()).toBeNull();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("não grava sem permissão", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("NEXT_NOT_FOUND"));
    await expect(saveCeremonyOrder(ids)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await stored()).toBeNull();
  });
});
