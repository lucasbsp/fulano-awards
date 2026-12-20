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
import { toBrasiliaLocal } from "@/lib/schedule";
import { getActiveEdition, listEditions } from "@/lib/queries";
import { createTestDb } from "@/test/db";
import {
  activateEdition,
  createEdition,
  deactivateEdition,
  saveEditionSchedule,
  setVotingStatus,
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

describe("agendamento", () => {
  const HOUR = 3_600_000;
  const at = (hours: number) => new Date(Date.now() + hours * HOUR);
  const local = (hours: number) => toBrasiliaLocal(at(hours));

  const row = async () => {
    const [value] = await db
      .select({
        status: editions.votingStatus,
        opensAt: editions.opensAt,
        closesAt: editions.closesAt,
        countdownMode: editions.countdownMode,
      })
      .from(editions)
      .where(eq(editions.id, id));
    return value;
  };

  const scheduleForm = (fields: Record<string, string>) => {
    const data = new FormData();
    const values = { id: String(id), opensAt: "", closesAt: "", countdownMode: "box", ...fields };
    for (const [key, value] of Object.entries(values)) data.append(key, value);
    return data;
  };

  beforeEach(async () => {
    await db.update(editions).set({ opensAt: null, closesAt: null, countdownMode: "banner" });
  });

  it("fechar à mão limpa só o prazo; reativar limpa tudo", async () => {
    await db.update(editions).set({ opensAt: at(-5), closesAt: at(5) });
    expect(await setVotingStatus(id, "closed")).toEqual({ ok: true, data: null });
    const closed = await row();
    expect(closed.status).toBe("closed");
    expect(closed.closesAt).toBeNull();
    expect(closed.opensAt).not.toBeNull();

    await db.update(editions).set({ opensAt: at(2), closesAt: at(5) });
    await deactivateEdition(id);
    await activateEdition(id);
    expect(await row()).toMatchObject({ status: "draft", opensAt: null, closesAt: null });
  });

  it("não encerra uma votação que ainda é rascunho", async () => {
    await db.update(editions).set({ votingStatus: "draft", opensAt: null, closesAt: null });
    expect(await setVotingStatus(id, "closed")).toMatchObject({ ok: false, error: "invalid" });
    expect((await row()).status).toBe("draft");

    // Rascunho com abertura agendada para o futuro também não tem o que encerrar.
    await db.update(editions).set({ votingStatus: "draft", opensAt: at(2), closesAt: at(5) });
    expect(await setVotingStatus(id, "closed")).toMatchObject({ ok: false, error: "invalid" });
    expect((await row()).status).toBe("draft");
  });

  it("reabrir sem prazo vencido mantém o comportamento atual", async () => {
    await db.update(editions).set({ votingStatus: "closed", closesAt: at(5) });
    expect(await setVotingStatus(id, "open")).toEqual({ ok: true, data: null });
    expect(await row()).toMatchObject({ status: "open" });
    await db.update(editions).set({ votingStatus: "closed", closesAt: null });
    expect(await setVotingStatus(id, "open")).toEqual({ ok: true, data: null });
  });

  it("reabrir com prazo vencido pede a escolha", async () => {
    await db.update(editions).set({ votingStatus: "open", closesAt: at(-1) });
    expect(await setVotingStatus(id, "open")).toMatchObject({
      ok: false,
      error: "deadline_choice_required",
    });
    expect((await row()).closesAt).not.toBeNull();

    // Novo prazo exige data futura.
    expect(
      await setVotingStatus(id, "open", { reopen: "new-deadline", closesAt: local(-2) }),
    ).toMatchObject({ ok: false, error: "invalid" });
    expect(await setVotingStatus(id, "open", { reopen: "new-deadline" })).toMatchObject({
      ok: false,
    });

    expect(
      await setVotingStatus(id, "open", { reopen: "new-deadline", closesAt: local(24) }),
    ).toEqual({ ok: true, data: null });
    const reopened = await row();
    expect(reopened.status).toBe("open");
    expect(reopened.closesAt!.getTime()).toBeGreaterThan(Date.now());
  });

  it("reabrir sem prazo limpa o prazo vencido", async () => {
    await db.update(editions).set({ votingStatus: "closed", closesAt: at(-1) });
    expect(await setVotingStatus(id, "open", { reopen: "no-deadline" })).toEqual({
      ok: true,
      data: null,
    });
    expect(await row()).toMatchObject({ status: "open", closesAt: null });
  });

  it("salva o agendamento e converte de Brasília para UTC", async () => {
    await db.update(editions).set({ votingStatus: "draft" });
    const result = await saveEditionSchedule(
      {},
      scheduleForm({ opensAt: local(24), closesAt: local(48) }),
    );
    expect(result).toMatchObject({ ok: true });
    const saved = await row();
    expect(saved.countdownMode).toBe("box");
    expect(saved.opensAt!.getTime() - Date.now()).toBeGreaterThan(23 * HOUR);
    expect(saved.closesAt!.getTime()).toBeGreaterThan(saved.opensAt!.getTime());
  });

  it("recusa prazo no passado, ordem invertida e abertura passada em rascunho", async () => {
    await db.update(editions).set({ votingStatus: "draft" });
    const past = await saveEditionSchedule({}, scheduleForm({ closesAt: local(-1) }));
    expect(past.fieldErrors?.closesAt).toBeTruthy();
    const order = await saveEditionSchedule(
      {},
      scheduleForm({ opensAt: local(10), closesAt: local(5) }),
    );
    expect(order.fieldErrors?.closesAt).toBeTruthy();
    const opening = await saveEditionSchedule({}, scheduleForm({ opensAt: local(-1) }));
    expect(opening.fieldErrors?.opensAt).toBeTruthy();
    expect(await row()).toMatchObject({ opensAt: null, closesAt: null });
  });

  it("ignora a abertura com a votação aberta e recusa prazo com ela encerrada", async () => {
    await db.update(editions).set({ votingStatus: "open" });
    await saveEditionSchedule({}, scheduleForm({ opensAt: local(5), closesAt: local(10) }));
    expect(await row()).toMatchObject({ status: "open", opensAt: null });

    await db.update(editions).set({ votingStatus: "closed", closesAt: null });
    const result = await saveEditionSchedule({}, scheduleForm({ closesAt: local(10) }));
    expect(result.fieldErrors?.closesAt).toBeTruthy();
  });

  it("grava a abertura que já aconteceu pelo relógio antes de mudar as datas", async () => {
    await db.update(editions).set({ votingStatus: "draft", opensAt: at(-2) });
    await saveEditionSchedule({}, scheduleForm({ closesAt: local(10) }));
    expect(await row()).toMatchObject({ status: "open", opensAt: null });
  });

  it("a leitura da edição ativa traz o status efetivo, o agendamento e a hora do banco", async () => {
    await db.update(editions).set({ votingStatus: "draft", opensAt: at(-1), closesAt: at(3) });
    const open = await getActiveEdition();
    expect(open).toMatchObject({ votingStatus: "open", countdownMode: "banner" });
    expect(open!.opensAt).toBe(new Date(open!.opensAt!).toISOString());
    expect(Math.abs(new Date(open!.serverNow).getTime() - Date.now())).toBeLessThan(60_000);

    await db.update(editions).set({ votingStatus: "open", opensAt: null, closesAt: at(-1) });
    expect((await getActiveEdition())!.votingStatus).toBe("closed");
    expect((await listEditions())[0].votingStatus).toBe("closed");

    await db.update(editions).set({ votingStatus: "draft", opensAt: at(2), closesAt: null });
    expect((await getActiveEdition())!.votingStatus).toBe("draft");
  });
});
