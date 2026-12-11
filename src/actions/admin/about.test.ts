import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { aboutSettings } from "@/db/schema";
import { getAboutSettings, getPublicAbout } from "@/lib/queries";
import { createTestDb } from "@/test/db";
import { saveAbout } from "./about";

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
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn() }));

const OLD_AVATAR = "/uploads/about/antigo-avatar.png";
const OLD_COVER = "/uploads/about/antiga-capa.png";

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
  await db.delete(aboutSettings);
});

const payload = (overrides: Record<string, unknown> = {}) => ({
  enabled: true,
  placement: "strip",
  displayName: "Fulano",
  tagline: "Jogos e café",
  avatarShape: "square",
  bio: "Olá",
  primaryButtonLabel: "Assistir",
  primaryButtonUrl: "https://youtube.com/@fulano",
  links: [{ label: "Site", url: "https://fulano.com" }],
  works: [
    { key: "a", prevIndex: null, title: "Jogo", description: "", url: "https://j.com", buttonLabel: "" },
  ],
  ...overrides,
});

function form(data: Record<string, unknown>, images: Record<string, string> = {}): FormData {
  const result = new FormData();
  result.append("payload", JSON.stringify(data));
  result.append("avatarMode", "none");
  for (const key of ["a", "b"]) result.append(`workImage_${key}Mode`, "none");
  for (const [field, value] of Object.entries(images)) {
    result.set(`${field}Mode`, "link");
    result.set(`${field}Url`, value);
  }
  return result;
}

const stored = async () => (await db.select().from(aboutSettings))[0];
const deleted = () => mocks.deleteStoredImage.mock.calls.map(([url]) => url).filter(Boolean);

describe("saveAbout", () => {
  it("grava dados válidos e a leitura pública devolve o DTO", async () => {
    const result = await saveAbout(
      {},
      form(payload(), { avatar: "https://img.com/a.png", workImage_a: "https://img.com/c.png" }),
    );
    expect(result).toMatchObject({ ok: true });
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/sobre");

    expect(await stored()).toMatchObject({
      enabled: true,
      placement: "strip",
      displayName: "Fulano",
      avatarUrl: "https://img.com/a.png",
      avatarShape: "square",
    });
    const about = await getPublicAbout();
    expect(about).toMatchObject({
      displayName: "Fulano",
      primaryButton: { label: "Assistir", url: "https://youtube.com/@fulano" },
      links: [{ label: "Site", url: "https://fulano.com/" }],
      works: [{ title: "Jogo", imageUrl: "https://img.com/c.png", buttonLabel: "Ver" }],
    });
  });

  it("sem linha ou desligada, a área não está ativa", async () => {
    expect(await getAboutSettings()).toMatchObject({ enabled: false, displayName: "", links: [] });
    expect(await getPublicAbout()).toBeNull();
    await saveAbout({}, form(payload({ enabled: false })));
    expect(await getPublicAbout()).toBeNull();
  });

  it("recusa endereço que não seja https", async () => {
    const result = await saveAbout(
      {},
      form(payload({ links: [{ label: "x", url: "http://fulano.com" }] })),
    );
    expect(result.ok).toBeUndefined();
    expect(result.fieldErrors).toHaveProperty(["links.0.url"]);
    expect(await stored()).toBeUndefined();
  });

  it("recusa mais de 8 links e mais de 6 destaques", async () => {
    const link = { label: "x", url: "https://a.com" };
    const tooManyLinks = await saveAbout({}, form(payload({ links: Array(9).fill(link) })));
    expect(tooManyLinks.fieldErrors).toHaveProperty("links");

    const works = Array.from({ length: 7 }, (_, i) => ({
      key: `w${i}`,
      prevIndex: null,
      title: "T",
      description: "",
      url: "https://a.com",
      buttonLabel: "",
    }));
    const tooManyWorks = await saveAbout({}, form(payload({ works })));
    expect(tooManyWorks.fieldErrors).toHaveProperty("works");
    expect(await stored()).toBeUndefined();
  });

  it("recusa ligar sem nome", async () => {
    const result = await saveAbout({}, form(payload({ displayName: "  " })));
    expect(result.fieldErrors).toHaveProperty("displayName");
    expect(await stored()).toBeUndefined();
  });

  it("recusa quem não é administrador", async () => {
    mocks.requireAdmin.mockRejectedValueOnce(new Error("redirect"));
    await expect(saveAbout({}, form(payload()))).rejects.toThrow("redirect");
    expect(await stored()).toBeUndefined();
  });

  it("apaga as imagens trocadas ou removidas e mantém as que continuam", async () => {
    await db.insert(aboutSettings).values({
      id: 1,
      enabled: true,
      displayName: "Antes",
      avatarUrl: OLD_AVATAR,
      works: [
        { title: "A", description: "", imageUrl: OLD_COVER, url: "https://a.com", buttonLabel: null },
        { title: "B", description: "", imageUrl: null, url: "https://b.com", buttonLabel: null },
      ],
    });
    // O destaque A mantém a capa (modo omitido); o avatar é trocado por um link.
    const data = form(
      payload({
        works: [
          { key: "a", prevIndex: 0, title: "A", description: "", url: "https://a.com", buttonLabel: "" },
        ],
      }),
      { avatar: "https://img.com/novo.png" },
    );
    data.delete("workImage_aMode");
    expect(await saveAbout({}, data)).toMatchObject({ ok: true });
    expect(deleted()).toEqual([OLD_AVATAR]);
    expect((await stored()).works[0].imageUrl).toBe(OLD_COVER);

    // Removendo o destaque, a capa antiga também sai.
    vi.clearAllMocks();
    expect(await saveAbout({}, form(payload({ works: [] })))).toMatchObject({ ok: true });
    expect(deleted()).toContain(OLD_COVER);
  });

  it("não apaga nada quando a validação da imagem falha", async () => {
    await db.insert(aboutSettings).values({ id: 1, displayName: "Antes", avatarUrl: OLD_AVATAR });
    const data = form(payload());
    data.set("avatarMode", "link");
    data.set("avatarUrl", "http://inseguro.com/a.png");
    const result = await saveAbout({}, data);
    expect(result.fieldErrors).toHaveProperty("avatar");
    expect(deleted()).toEqual([]);
    expect((await stored()).avatarUrl).toBe(OLD_AVATAR);
  });
});
