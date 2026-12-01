import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { editions, siteSettings } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { resetIdentity, saveIdentity } from "./identity";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  deleteStoredImage: vi.fn<(url: string | null | undefined) => Promise<void>>(),
}));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
// Só a exclusão é simulada: nenhum arquivo é tocado.
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  deleteStoredImage: mocks.deleteStoredImage,
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const OLD_BANNER = "/uploads/banners/antigo.png";
const OLD_LOGO = "/uploads/logos/antigo.png";
const NEW_BANNER = "https://exemplo.com/banner.png";

let db: Db;
let editionId = 0;

beforeAll(async () => {
  db = await createTestDb();
  const [edition] = await db
    .insert(editions)
    .values({ name: "Teste", year: 2026 })
    .returning({ id: editions.id });
  editionId = edition.id;
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(siteSettings);
  await db.insert(siteSettings).values({ id: 1, siteName: "Antes", logoUrl: OLD_LOGO });
  await db
    .update(editions)
    .set({ isActive: true, accentColor: "#111111", bannerUrl: OLD_BANNER })
    .where(eq(editions.id, editionId));
});

function form(): FormData {
  const data = new FormData();
  const values = {
    siteName: "Depois",
    primaryColor: "#00FF00",
    logoMode: "link",
    logoUrl: "https://exemplo.com/logo.png",
    editionId: String(editionId),
    accentColor: "#FF0000",
    bannerMode: "link",
    bannerUrl: NEW_BANNER,
  };
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  return data;
}

const stored = async () => ({
  site: (await db.select().from(siteSettings))[0],
  edition: (await db.select().from(editions).where(eq(editions.id, editionId)))[0],
});

const deleted = () => mocks.deleteStoredImage.mock.calls.map(([url]) => url).filter(Boolean);

describe("saveIdentity", () => {
  it("grava o site e a edição ativa e apaga os arquivos trocados", async () => {
    expect(await saveIdentity({}, form())).toMatchObject({ ok: true });

    const { site, edition } = await stored();
    expect(site).toMatchObject({
      siteName: "Depois",
      primaryColor: "#00ff00",
      logoUrl: "https://exemplo.com/logo.png",
    });
    expect(edition).toMatchObject({ accentColor: "#ff0000", bannerUrl: NEW_BANNER });
    expect(deleted()).toEqual([OLD_LOGO, OLD_BANNER]);
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/identidade");
  });

  it("não grava nada se a edição deixou de ser a ativa", async () => {
    await db.update(editions).set({ isActive: false }).where(eq(editions.id, editionId));

    expect(await saveIdentity({}, form())).toEqual({
      message: "A edição ativa mudou. Recarregue a página.",
    });

    const { site, edition } = await stored();
    expect(site.siteName).toBe("Antes");
    expect(edition.bannerUrl).toBe(OLD_BANNER);
    expect(deleted()).toEqual([]);
  });
});

describe("resetIdentity", () => {
  it("zera o site e a edição ativa e apaga os arquivos", async () => {
    expect(await resetIdentity(editionId)).toEqual({ ok: true, data: null });

    const { site, edition } = await stored();
    expect(site).toMatchObject({ siteName: null, primaryColor: null, logoUrl: null });
    expect(edition).toMatchObject({ accentColor: null, bannerUrl: null });
    expect(deleted()).toEqual([OLD_LOGO, OLD_BANNER]);
  });

  it("recusa uma edição que não é a ativa, sem mudar nada", async () => {
    await db.update(editions).set({ isActive: false }).where(eq(editions.id, editionId));

    expect(await resetIdentity(editionId)).toMatchObject({ ok: false, error: "conflict" });
    expect((await stored()).site.siteName).toBe("Antes");
    expect(deleted()).toEqual([]);
  });
});
