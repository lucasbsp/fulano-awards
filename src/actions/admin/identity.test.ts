import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { siteSettings } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { resetIdentity, saveIdentity } from "./identity";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  deleteStoredImage: vi.fn<(url: string | null | undefined) => Promise<void>>(),
  put: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({ put: mocks.put, del: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
// Só a exclusão é simulada: nenhum arquivo é tocado.
vi.mock("@/lib/storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/storage")>()),
  deleteStoredImage: mocks.deleteStoredImage,
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const OLD_LOGO = "/uploads/logos/antigo.png";
const OLD_FAVICON = "/uploads/favicons/antigo.png";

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
  vi.unstubAllEnvs();
  await db.delete(siteSettings);
  await db.insert(siteSettings).values({ id: 1, siteName: "Antes", logoUrl: OLD_LOGO, faviconUrl: OLD_FAVICON });
});

function form(): FormData {
  const data = new FormData();
  const values = {
    siteName: "Depois",
    primaryColor: "#00FF00",
    logoMode: "link",
    logoUrl: "https://exemplo.com/logo.png",
    faviconMode: "link",
    faviconUrl: "https://exemplo.com/icone.png",
  };
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  return data;
}

const stored = async () => (await db.select().from(siteSettings))[0];

const deleted = () => mocks.deleteStoredImage.mock.calls.map(([url]) => url).filter(Boolean);

describe("saveIdentity", () => {
  it("grava título, cor primária, logotipo e ícone e apaga os arquivos trocados", async () => {
    expect(await saveIdentity({}, form())).toMatchObject({ ok: true });

    expect(await stored()).toMatchObject({
      siteName: "Depois",
      primaryColor: "#00ff00",
      logoUrl: "https://exemplo.com/logo.png",
      faviconUrl: "https://exemplo.com/icone.png",
    });
    expect(deleted()).toEqual([OLD_LOGO, OLD_FAVICON]);
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/identidade");
  });
});

describe("saveIdentity (ícone do site)", () => {
  it("sem os campos do ícone, mantém o ícone atual e não apaga nada", async () => {
    const data = new FormData();
    data.append("siteName", "Depois");
    expect(await saveIdentity({}, data)).toMatchObject({ ok: true });

    expect(await stored()).toMatchObject({ logoUrl: OLD_LOGO, faviconUrl: OLD_FAVICON });
    expect(deleted()).toEqual([]);
  });

  it("modo Nenhuma limpa o ícone e apaga o arquivo enviado", async () => {
    const data = form();
    data.set("faviconMode", "none");
    expect(await saveIdentity({}, data)).toMatchObject({ ok: true });

    expect((await stored()).faviconUrl).toBeNull();
    expect(deleted()).toContain(OLD_FAVICON);
  });

  it("link inválido do ícone volta erro no campo e não grava nem apaga", async () => {
    const data = form();
    data.set("faviconUrl", "http://exemplo.com/icone.png");
    const result = await saveIdentity({}, data);

    expect(result.fieldErrors?.favicon).toBeTruthy();
    expect(await stored()).toMatchObject({ siteName: "Antes", faviconUrl: OLD_FAVICON });
    expect(deleted()).toEqual([]);
  });
});

describe("saveIdentity (ícone .ico)", () => {
  const icoFile = () => {
    const bytes = new Uint8Array(22);
    new DataView(bytes.buffer).setUint16(2, 1, true);
    new DataView(bytes.buffer).setUint16(4, 1, true);
    return new File([bytes], "icone.ico", { type: "image/x-icon" });
  };

  it("grava o .ico enviado como ícone e apaga o antigo", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "teste");
    const url = "https://x.public.blob.vercel-storage.com/favicons/novo.ico";
    mocks.put.mockResolvedValue({ url });
    const data = form();
    data.set("faviconMode", "upload");
    data.delete("faviconUrl");
    data.set("faviconFile", icoFile());

    expect(await saveIdentity({}, data)).toMatchObject({ ok: true });
    expect((await stored()).faviconUrl).toBe(url);
    expect(deleted()).toContain(OLD_FAVICON);
  });

  it("o mesmo .ico no logotipo é recusado e nada é gravado", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "teste");
    const data = form();
    data.set("logoMode", "upload");
    data.delete("logoUrl");
    data.set("logoFile", icoFile());

    const result = await saveIdentity({}, data);
    expect(result.fieldErrors?.logo).toBe("Envie uma imagem JPEG, PNG, WebP ou AVIF.");
    expect(mocks.put).not.toHaveBeenCalled();
    expect(await stored()).toMatchObject({ siteName: "Antes", logoUrl: OLD_LOGO });
  });
});

describe("resetIdentity", () => {
  it("zera o site e apaga o logotipo e o ícone enviados", async () => {
    expect(await resetIdentity()).toEqual({ ok: true, data: null });

    expect(await stored()).toMatchObject({ siteName: null, primaryColor: null,
      logoUrl: null,
      faviconUrl: null,
    });
    expect(deleted()).toEqual([OLD_LOGO, OLD_FAVICON]);
  });
});
