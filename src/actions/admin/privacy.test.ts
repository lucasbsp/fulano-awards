import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { closeDb, type Db } from "@/db";
import { privacySettings } from "@/db/schema";
import { DEFAULT_PRIVACY_TEXT } from "@/lib/privacy";
import { getPrivacySettings, getStoredPrivacySettings } from "@/lib/queries";
import { createTestDb } from "@/test/db";
import { resetPrivacyText, savePrivacy } from "./privacy";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn() }));

vi.mock("@/lib/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/server", () => ({ connection: vi.fn() }));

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
  await db.delete(privacySettings);
});

function form(contactEmail: string, body: string): FormData {
  const data = new FormData();
  data.append("contactEmail", contactEmail);
  data.append("body", body);
  return data;
}

const rows = () => db.select().from(privacySettings);

describe("savePrivacy", () => {
  it("cria e depois atualiza a linha única", async () => {
    expect(await savePrivacy({}, form("contato@exemplo.com", "Primeiro"))).toMatchObject({
      ok: true,
    });
    await savePrivacy({}, form("outro@exemplo.com", "## A\r\nSegundo"));

    expect(await rows()).toHaveLength(1);
    expect((await rows())[0]).toMatchObject({
      id: 1,
      contactEmail: "outro@exemplo.com",
      body: "## A\nSegundo",
    });
    expect(mocks.requireAdmin).toHaveBeenCalledWith("/admin/privacidade");
  });

  it.each(["", DEFAULT_PRIVACY_TEXT.replaceAll("\n", "\r\n")])(
    "grava null para e-mail vazio e texto vazio ou padrão",
    async (body) => {
      await savePrivacy({}, form("contato@exemplo.com", "Meu texto"));
      await savePrivacy({}, form("", body));

      expect((await rows())[0]).toMatchObject({ contactEmail: null, body: null });
    },
  );

  it("não grava nada com e-mail inválido", async () => {
    const result = await savePrivacy({}, form("contato", "Meu texto"));

    expect(result.fieldErrors).toEqual({ contactEmail: "Informe um e-mail válido." });
    expect(await rows()).toEqual([]);
  });
});

describe("resetPrivacyText", () => {
  it("zera o texto e mantém o e-mail", async () => {
    await savePrivacy({}, form("contato@exemplo.com", "Meu texto"));

    expect(await resetPrivacyText()).toEqual({ ok: true, data: null });

    expect((await rows())[0]).toMatchObject({ contactEmail: "contato@exemplo.com", body: null });
  });

  it("sem linha gravada, não cria nenhuma", async () => {
    expect(await resetPrivacyText()).toEqual({ ok: true, data: null });
    expect(await rows()).toEqual([]);
  });
});

// Por último: apaga a tabela do banco em memória.
describe("sem a migration", () => {
  it("o admin recebe null e a página pública fica no padrão", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await db.execute(sql`drop table privacy_settings`);

    expect(await getStoredPrivacySettings()).toBeNull();
    expect(await getPrivacySettings()).toEqual({ contactEmail: null, body: null });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
