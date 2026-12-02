import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { closeDb, type Db } from "@/db";
import { editions } from "@/db/schema";
import { createTestDb } from "@/test/db";
import {
  activateEdition,
  createEdition,
  deactivateEdition,
  updateEdition,
} from "./editions";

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
    expect(await deactivateEdition(id + 999)).toMatchObject({
      ok: false,
      error: "invalid",
    });
    expect(await stored()).toEqual({ isActive: true, status: "open" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe("cor do banner", () => {
  const LINK = "https://exemplo.com/banner.png";

  function form(fields: Record<string, string>): FormData {
    const data = new FormData();
    const values = { id: String(id), name: "Teste", year: "2026", ...fields };
    for (const [key, value] of Object.entries(values)) data.append(key, value);
    return data;
  }

  const colorRow = async () => {
    const [row] = await db
      .select({
        bannerColor: editions.bannerColor,
        bannerUrl: editions.bannerUrl,
      })
      .from(editions)
      .where(eq(editions.id, id));
    return row;
  };

  beforeEach(async () => {
    await db.update(editions).set({ bannerColor: null, bannerUrl: null });
  });

  it("grava a cor quando não há imagem e vazio volta ao padrão (null)", async () => {
    expect(
      await updateEdition(
        {},
        form({ bannerMode: "none", bannerColor: "#AA0000" }),
      ),
    ).toMatchObject({
      ok: true,
    });
    expect(await colorRow()).toEqual({
      bannerColor: "#aa0000",
      bannerUrl: null,
    });

    await updateEdition({}, form({ bannerMode: "none", bannerColor: "" }));
    expect(await colorRow()).toEqual({ bannerColor: null, bannerUrl: null });
  });

  it("preserva a cor salva quando a edição tem imagem", async () => {
    await db.update(editions).set({ bannerColor: "#112233" });
    await updateEdition({}, form({ bannerMode: "link", bannerUrl: LINK }));
    expect(await colorRow()).toEqual({
      bannerColor: "#112233",
      bannerUrl: LINK,
    });

    // Mesmo que um valor diferente seja enviado, a imagem manda.
    await updateEdition(
      {},
      form({ bannerMode: "link", bannerUrl: LINK, bannerColor: "#ff0000" }),
    );
    expect(await colorRow()).toEqual({
      bannerColor: "#112233",
      bannerUrl: LINK,
    });
  });

  it("recusa cor inválida", async () => {
    const result = await updateEdition(
      {},
      form({ bannerMode: "none", bannerColor: "azul" }),
    );
    expect(result.fieldErrors?.bannerColor).toBeTruthy();
  });

  it("cria edição com a cor do banner", async () => {
    await createEdition(
      {},
      form({
        id: "",
        name: "Nova",
        year: "2027",
        bannerMode: "none",
        bannerColor: "#00ff00",
      }),
    );
    const [created] = await db
      .select()
      .from(editions)
      .where(eq(editions.name, "Nova"));
    expect(created.bannerColor).toBe("#00ff00");
    await db.delete(editions).where(eq(editions.name, "Nova"));
  });
});
