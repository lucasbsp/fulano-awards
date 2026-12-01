import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { editions } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { activateEdition, deactivateEdition } from "./editions";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), refresh: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("server-only", () => ({}));

let db: Db;
let id = 0;

beforeAll(async () => {
  db = await createTestDb();
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026 })
    .returning({ id: editions.id });
  id = edition.id;
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.update(editions).set({ isActive: true, votingStatus: "open" });
});

async function stored() {
  const [row] = await db
    .select({ isActive: editions.isActive, status: editions.votingStatus })
    .from(editions)
    .where(eq(editions.id, id));
  return row;
}

describe("deactivateEdition", () => {
  it("deixa o site sem edição ativa e mantém o status", async () => {
    expect(await deactivateEdition(id)).toEqual({ ok: true, data: null });
    expect(await stored()).toEqual({ isActive: false, status: "open" });
    expect(mocks.requireAdmin).toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("volta como rascunho ao ser reativada", async () => {
    await deactivateEdition(id);
    await activateEdition(id);
    expect(await stored()).toEqual({ isActive: true, status: "draft" });
  });

  it("não mexe no status de uma edição que já está ativa", async () => {
    await activateEdition(id);
    expect(await stored()).toEqual({ isActive: true, status: "open" });
  });

  it("recusa um id inexistente sem mexer em nada", async () => {
    expect(await deactivateEdition(id + 999)).toMatchObject({ ok: false, error: "invalid" });
    expect(await stored()).toEqual({ isActive: true, status: "open" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
