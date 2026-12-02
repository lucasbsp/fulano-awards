import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { siteSettings } from "@/db/schema";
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

const OLD_LOGO = "/uploads/logos/antigo.png";

let db: Db;

beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

afterAll(async () => {
  await closeDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.delete(siteSettings);
  await db.insert(siteSettings).values({ id: 1, siteName: "Antes", logoUrl: OLD_LOGO });
});

function form(): FormData {
  const data = new FormData();
  const values = {
    siteName: "Depois",
    primaryColor: "#00FF00",
    logoMode: "link",
    logoUrl: "https://exemplo.com/logo.png",
  };
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  return data;
}

const stored = async () => (await db.select().from(siteSettings))[0];

const deleted = () => mocks.deleteStoredImage.mock.calls.map(([url]) => url).filter(Boolean);

describe("saveIdentity", () => {
  it("grava título, cor primária e logotipo e apaga o logotipo trocado", async () => {
    expect(await saveIdentity({}, form())).toMatchObject({ ok: true });

    expect(await stored()).toMatchObject({
      siteName: "Depois",
      primaryColor: "#00ff00",
      logoUrl: "https://exemplo.com/logo.png",
    });
    expect(deleted()).toEqual([OLD_LOGO]);
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/identidade");
  });
});

describe("resetIdentity", () => {
  it("zera o site e apaga o logotipo enviado", async () => {
    expect(await resetIdentity()).toEqual({ ok: true, data: null });

    expect(await stored()).toMatchObject({ siteName: null, primaryColor: null, logoUrl: null });
    expect(deleted()).toEqual([OLD_LOGO]);
  });
});
