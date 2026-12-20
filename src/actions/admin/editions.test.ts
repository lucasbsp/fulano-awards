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
  saveResultsPublication,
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
    const values = {
      id: String(id),
      intent: "schedule-open",
      opensAt: "",
      closesAt: "",
      countdownMode: "box",
      ...fields,
    };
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
    const past = await saveEditionSchedule(
      {},
      scheduleForm({ opensAt: local(5), closesAt: local(-1) }),
    );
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
    const close = { intent: "schedule-close" };
    await saveEditionSchedule(
      {},
      scheduleForm({ ...close, opensAt: local(5), closesAt: local(10) }),
    );
    expect(await row()).toMatchObject({ status: "open", opensAt: null });

    await db.update(editions).set({ votingStatus: "closed", closesAt: null });
    const result = await saveEditionSchedule({}, scheduleForm({ ...close, closesAt: local(10) }));
    expect(result).toEqual({ message: "A votação já foi encerrada." });
  });

  it("grava a abertura que já aconteceu pelo relógio antes de mudar as datas", async () => {
    await db.update(editions).set({ votingStatus: "draft", opensAt: at(-2) });
    await saveEditionSchedule(
      {},
      scheduleForm({ intent: "schedule-close", closesAt: local(10) }),
    );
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

describe("publicação dos resultados", () => {
  const HOUR = 3_600_000;
  const at = (hours: number) => new Date(Date.now() + hours * HOUR);
  const local = (hours: number) => toBrasiliaLocal(at(hours));

  const row = async () => {
    const [value] = await db
      .select({
        status: editions.votingStatus,
        opensAt: editions.opensAt,
        closesAt: editions.closesAt,
        hideResults: editions.hideResults,
        resultsAt: editions.resultsAt,
      })
      .from(editions)
      .where(eq(editions.id, id));
    return value;
  };

  const scheduleForm = (fields: Record<string, string>) => {
    const data = new FormData();
    const values = {
      id: String(id),
      intent: "schedule-close",
      opensAt: "",
      closesAt: "",
      countdownMode: "banner",
      resultsMode: "publish",
      resultsAt: "",
      resolution: "",
      ...fields,
    };
    for (const [key, value] of Object.entries(values)) data.append(key, value);
    return data;
  };

  beforeEach(async () => {
    await db
      .update(editions)
      .set({ votingStatus: "open", opensAt: null, closesAt: null, hideResults: false, resultsAt: null });
  });

  describe("ao encerrar (setVotingStatus)", () => {
    it("sem escolha, publica na hora como sempre", async () => {
      expect(await setVotingStatus(id, "closed")).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ status: "closed", hideResults: false, resultsAt: null });
      expect((await getActiveEdition())!.resultsPublic).toBe(true);
    });

    it("modo publish explícito", async () => {
      await setVotingStatus(id, "closed", { results: { mode: "publish" } });
      expect(await row()).toMatchObject({ hideResults: false, resultsAt: null });
    });

    it("modo schedule com data futura oculta até a data", async () => {
      expect(
        await setVotingStatus(id, "closed", { results: { mode: "schedule", at: local(24) } }),
      ).toEqual({ ok: true, data: null });
      const saved = await row();
      expect(saved).toMatchObject({ status: "closed", hideResults: true, closesAt: null });
      expect(saved.resultsAt!.getTime() - Date.now()).toBeGreaterThan(23 * HOUR);
      expect((await getActiveEdition())!.resultsPublic).toBe(false);
    });

    it("modo schedule com data passada ou sem data é recusado sem mexer em nada", async () => {
      for (const results of [
        { mode: "schedule", at: local(-1) },
        { mode: "schedule" },
        { mode: "schedule", at: "amanhã" },
      ]) {
        expect(await setVotingStatus(id, "closed", { results })).toMatchObject({
          ok: false,
          error: "invalid",
        });
      }
      expect(await row()).toMatchObject({ status: "open", hideResults: false, resultsAt: null });
    });

    it("modo desconhecido é recusado", async () => {
      expect(await setVotingStatus(id, "closed", { results: { mode: "tudo" } })).toMatchObject({
        ok: false,
      });
      expect((await row()).status).toBe("open");
    });

    it("modo hidden oculta sem data", async () => {
      await setVotingStatus(id, "closed", { results: { mode: "hidden" } });
      expect(await row()).toMatchObject({ status: "closed", hideResults: true, resultsAt: null });
      expect((await getActiveEdition())!.resultsPublic).toBe(false);
    });

    it("com prazo agendado e publicação marcada, fechar à mão não viola o banco", async () => {
      await db.update(editions).set({ closesAt: at(2) });
      expect(
        await setVotingStatus(id, "closed", { results: { mode: "schedule", at: local(5) } }),
      ).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ closesAt: null, hideResults: true });
    });
  });

  describe("reabrir e voltar a rascunho", () => {
    it("reabrir limpa results_at e hide_results", async () => {
      await db.update(editions).set({ votingStatus: "closed", hideResults: true, resultsAt: at(5) });
      expect(await setVotingStatus(id, "open")).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ status: "open", hideResults: false, resultsAt: null });
    });

    it("reabrir com novo prazo também limpa a publicação", async () => {
      await db.update(editions).set({
        votingStatus: "closed",
        closesAt: at(-3),
        hideResults: true,
        resultsAt: at(-1),
      });
      await setVotingStatus(id, "open", { reopen: "new-deadline", closesAt: local(24) });
      expect(await row()).toMatchObject({ status: "open", hideResults: false, resultsAt: null });
    });

    it("abrir um rascunho mantém a publicação configurada no agendamento", async () => {
      await db
        .update(editions)
        .set({ votingStatus: "draft", closesAt: at(3), hideResults: true, resultsAt: at(5) });
      expect(await setVotingStatus(id, "open")).toEqual({ ok: true, data: null });
      const saved = await row();
      expect(saved).toMatchObject({ status: "open", hideResults: true });
      expect(saved.resultsAt).not.toBeNull();
    });

    it("abrir um rascunho vencido com prazo depois da publicação mantém ocultos, sem data", async () => {
      await db
        .update(editions)
        .set({ votingStatus: "draft", closesAt: at(-3), hideResults: true, resultsAt: at(2) });
      expect(
        await setVotingStatus(id, "open", { reopen: "new-deadline", closesAt: local(24) }),
      ).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ status: "open", hideResults: true, resultsAt: null });
    });

    it("voltar a rascunho apaga datas e publicação", async () => {
      await db.update(editions).set({
        votingStatus: "closed",
        opensAt: at(-9),
        hideResults: true,
        resultsAt: at(5),
      });
      expect(await setVotingStatus(id, "draft")).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({
        status: "draft",
        opensAt: null,
        closesAt: null,
        hideResults: false,
        resultsAt: null,
      });
    });

    it("reativar a edição limpa a publicação", async () => {
      await db.update(editions).set({ isActive: false, hideResults: true, resultsAt: at(5), closesAt: at(2) });
      await activateEdition(id);
      expect(await row()).toMatchObject({ status: "draft", closesAt: null, hideResults: false, resultsAt: null });
    });
  });

  describe("saveResultsPublication", () => {
    beforeEach(async () => {
      await db.update(editions).set({ votingStatus: "closed" });
    });

    it("publish: público na hora", async () => {
      await db.update(editions).set({ hideResults: true, resultsAt: at(5) });
      expect(await saveResultsPublication(id, "publish")).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ hideResults: false, resultsAt: null });
      expect((await getActiveEdition())!.resultsPublic).toBe(true);
      expect(mocks.requireAdmin).toHaveBeenCalled();
      expect(mocks.refresh).toHaveBeenCalled();
    });

    it("schedule: oculta até a data futura", async () => {
      expect(await saveResultsPublication(id, "schedule", local(24))).toEqual({ ok: true, data: null });
      const saved = await row();
      expect(saved.hideResults).toBe(true);
      expect(saved.resultsAt!.getTime() - Date.now()).toBeGreaterThan(23 * HOUR);
      expect((await getActiveEdition())!.resultsPublic).toBe(false);
    });

    it("schedule com data passada, vazia ou inválida é recusado e não grava", async () => {
      for (const when of [local(-1), undefined, "ontem"]) {
        expect(await saveResultsPublication(id, "schedule", when)).toMatchObject({
          ok: false,
          error: "invalid",
        });
      }
      expect(await row()).toMatchObject({ hideResults: false, resultsAt: null });
    });

    it("hidden: oculta sem data e apaga a data anterior", async () => {
      await db.update(editions).set({ hideResults: true, resultsAt: at(5) });
      expect(await saveResultsPublication(id, "hidden")).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ hideResults: true, resultsAt: null });
    });

    it("contagem: grava só ao agendar; ausente não altera", async () => {
      const countdown = async () => {
        const [{ countdownMode }] = await db
          .select({ countdownMode: editions.countdownMode })
          .from(editions)
          .where(eq(editions.id, id));
        return countdownMode;
      };
      await db.update(editions).set({ countdownMode: "box" });

      await saveResultsPublication(id, "schedule", local(24));
      expect(await countdown()).toBe("box");
      await saveResultsPublication(id, "publish", undefined, "banner");
      await saveResultsPublication(id, "hidden", undefined, "banner");
      expect(await countdown()).toBe("box");
      expect(await saveResultsPublication(id, "schedule", local(24), "banner")).toEqual({
        ok: true,
        data: null,
      });
      expect(await countdown()).toBe("banner");
    });

    it("contagem inválida é recusada sem gravar nada", async () => {
      expect(await saveResultsPublication(id, "schedule", local(24), "piscando")).toEqual({
        ok: false,
        error: "invalid",
        message: "Escolha como mostrar a contagem.",
      });
      expect(await row()).toMatchObject({ hideResults: false, resultsAt: null });
    });

    it("ignora a data quando o modo não é schedule", async () => {
      await saveResultsPublication(id, "hidden", local(24));
      expect(await row()).toMatchObject({ hideResults: true, resultsAt: null });
    });

    it("funciona com o encerramento automático (prazo vencido, status gravado aberto)", async () => {
      await db.update(editions).set({ votingStatus: "open", closesAt: at(-2) });
      expect(await saveResultsPublication(id, "schedule", local(5))).toEqual({ ok: true, data: null });
      expect(await row()).toMatchObject({ status: "closed", hideResults: true });
    });

    it("recusa edição que não está encerrada, sem gravar", async () => {
      for (const votingStatus of ["open", "draft"] as const) {
        await db.update(editions).set({ votingStatus, opensAt: null, closesAt: null });
        expect(await saveResultsPublication(id, "hidden")).toEqual({
          ok: false,
          error: "invalid",
          message: "Os resultados só podem ser publicados depois do encerramento.",
        });
        expect((await row()).hideResults).toBe(false);
      }
    });

    it("recusa modo inválido, id inválido e edição inexistente", async () => {
      expect(await saveResultsPublication(id, "tudo")).toMatchObject({ ok: false });
      expect(await saveResultsPublication(-1, "publish")).toMatchObject({ ok: false });
      expect(await saveResultsPublication(id + 999, "publish")).toMatchObject({ ok: false });
    });
  });

  describe("saveEditionSchedule", () => {
    it("conflito sem resolução (publicação sem encerramento) não grava nada", async () => {
      const result = await saveEditionSchedule(
        {},
        scheduleForm({ resultsMode: "schedule", resultsAt: local(24), countdownMode: "box" }),
      );
      expect(result).toEqual({
        conflict: {
          kind: "closing-missing",
          closesAt: null,
          resultsAt: expect.stringMatching(/^\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/),
        },
      });
      expect(await row()).toMatchObject({ closesAt: null, hideResults: false, resultsAt: null });
      const [{ countdownMode }] = await db
        .select({ countdownMode: editions.countdownMode })
        .from(editions)
        .where(eq(editions.id, id));
      expect(countdownMode).toBe("banner");
      expect(mocks.refresh).not.toHaveBeenCalled();
    });

    it("close-with-results grava o encerramento igual à publicação", async () => {
      const result = await saveEditionSchedule(
        {},
        scheduleForm({ resultsMode: "schedule", resultsAt: local(24), resolution: "close-with-results" }),
      );
      expect(result).toMatchObject({ ok: true });
      const saved = await row();
      expect(saved.hideResults).toBe(true);
      expect(saved.closesAt!.getTime()).toBe(saved.resultsAt!.getTime());
    });

    it("publicação antes do encerramento: conflito formatado, sem gravar", async () => {
      const result = await saveEditionSchedule(
        {},
        scheduleForm({ closesAt: local(48), resultsMode: "schedule", resultsAt: local(24) }),
      );
      expect(result.conflict).toMatchObject({
        kind: "results-before-closing",
        closesAt: expect.any(String),
        resultsAt: expect.any(String),
      });
      expect(await row()).toMatchObject({ closesAt: null, hideResults: false, resultsAt: null });
    });

    it("close-at-results antecipa o encerramento", async () => {
      await saveEditionSchedule(
        {},
        scheduleForm({
          closesAt: local(48),
          resultsMode: "schedule",
          resultsAt: local(24),
          resolution: "close-at-results",
        }),
      );
      const saved = await row();
      expect(saved.closesAt!.getTime()).toBe(saved.resultsAt!.getTime());
      expect(saved.resultsAt!.getTime() - Date.now()).toBeLessThan(25 * HOUR);
    });

    it("results-at-close adia a publicação para o encerramento", async () => {
      await saveEditionSchedule(
        {},
        scheduleForm({
          closesAt: local(48),
          resultsMode: "schedule",
          resultsAt: local(24),
          resolution: "results-at-close",
        }),
      );
      const saved = await row();
      expect(saved.hideResults).toBe(true);
      expect(saved.resultsAt!.getTime()).toBe(saved.closesAt!.getTime());
      expect(saved.closesAt!.getTime() - Date.now()).toBeGreaterThan(47 * HOUR);
    });

    it("resolução inválida para o conflito vira erro de campo e não grava", async () => {
      const result = await saveEditionSchedule(
        {},
        scheduleForm({
          closesAt: local(48),
          resultsMode: "schedule",
          resultsAt: local(24),
          resolution: "close-with-results",
        }),
      );
      expect(result.fieldErrors?.resolution).toBeTruthy();
      expect(await row()).toMatchObject({ closesAt: null, hideResults: false });
    });

    it("publicação igual ao encerramento é aceita sem aviso", async () => {
      const when = local(24);
      const result = await saveEditionSchedule(
        {},
        scheduleForm({ closesAt: when, resultsMode: "schedule", resultsAt: when }),
      );
      expect(result).toMatchObject({ ok: true });
      const saved = await row();
      expect(saved.closesAt!.getTime()).toBe(saved.resultsAt!.getTime());
    });

    it("publicação depois do encerramento é aceita; hidden e publish gravam o esperado", async () => {
      await saveEditionSchedule(
        {},
        scheduleForm({ closesAt: local(24), resultsMode: "schedule", resultsAt: local(48) }),
      );
      expect(await row()).toMatchObject({ hideResults: true });
      await saveEditionSchedule({}, scheduleForm({ closesAt: local(24), resultsMode: "hidden" }));
      expect(await row()).toMatchObject({ hideResults: true, resultsAt: null });
      await saveEditionSchedule({}, scheduleForm({ closesAt: local(24), resultsMode: "publish" }));
      expect(await row()).toMatchObject({ hideResults: false, resultsAt: null });
    });

    it("publicação no passado é erro de campo", async () => {
      const result = await saveEditionSchedule(
        {},
        scheduleForm({ closesAt: local(24), resultsMode: "schedule", resultsAt: local(-1) }),
      );
      expect(result.fieldErrors?.resultsAt).toBe("Informe uma data e hora no futuro.");
    });

    it("abertura depois da publicação dos resultados usada como encerramento é recusada", async () => {
      await db.update(editions).set({ votingStatus: "draft" });
      const result = await saveEditionSchedule(
        {},
        scheduleForm({
          intent: "schedule-open",
          opensAt: local(10),
          resultsMode: "schedule",
          resultsAt: local(5),
          resolution: "close-with-results",
        }),
      );
      expect(result.fieldErrors?.opensAt).toBe(
        "A abertura precisa ser antes da publicação dos resultados.",
      );
      expect(await row()).toMatchObject({ opensAt: null, closesAt: null });
    });

    it("edição encerrada: recusa qualquer intenção sem gravar nada", async () => {
      await db.update(editions).set({ votingStatus: "closed", hideResults: true, resultsAt: at(5) });
      const before = await row();
      for (const intent of ["schedule-open", "schedule-close", "remove"]) {
        const result = await saveEditionSchedule(
          {},
          scheduleForm({ intent, opensAt: local(1), closesAt: local(10) }),
        );
        expect(result).toEqual({ message: "A votação já foi encerrada." });
      }
      expect(await row()).toEqual(before);
    });

    it("agendar sem data é recusado sem gravar", async () => {
      for (const resultsMode of ["publish", "hidden"]) {
        const result = await saveEditionSchedule({}, scheduleForm({ resultsMode }));
        expect(result).toEqual({
          fieldErrors: { closesAt: "Informe a data e hora do encerramento." },
        });
      }
      expect(await row()).toMatchObject({ closesAt: null, hideResults: false });

      await db.update(editions).set({ votingStatus: "draft" });
      const opening = await saveEditionSchedule(
        {},
        scheduleForm({ intent: "schedule-open", closesAt: local(10) }),
      );
      expect(opening).toEqual({
        fieldErrors: { opensAt: "Informe a data e hora da abertura." },
      });
      expect(await row()).toMatchObject({ opensAt: null, closesAt: null });
      expect(mocks.refresh).not.toHaveBeenCalled();
    });

    it("recusa intenção ausente ou que não combina com o status", async () => {
      const missing = await saveEditionSchedule(
        {},
        scheduleForm({ intent: "", closesAt: local(5) }),
      );
      expect(missing.fieldErrors?.intent).toBeTruthy();
      expect(
        await saveEditionSchedule(
          {},
          scheduleForm({ intent: "schedule-open", opensAt: local(5) }),
        ),
      ).toEqual({ message: "A votação já abriu." });
      await db.update(editions).set({ votingStatus: "draft" });
      expect(await saveEditionSchedule({}, scheduleForm({ closesAt: local(5) }))).toEqual({
        message: "A votação não está aberta.",
      });
      expect(await row()).toMatchObject({ opensAt: null, closesAt: null });
    });

    it("remover o encerramento mantém a votação aberta e os resultados ocultos", async () => {
      await db.update(editions).set({ closesAt: at(2), hideResults: true, resultsAt: at(5) });
      expect(await saveEditionSchedule({}, scheduleForm({ intent: "remove" }))).toEqual({
        ok: true,
        message: "Agendamento removido.",
      });
      expect(await row()).toMatchObject({
        status: "open",
        closesAt: null,
        hideResults: true,
        resultsAt: null,
      });
      expect(mocks.refresh).toHaveBeenCalled();
    });

    it("remover a abertura apaga também o encerramento do rascunho", async () => {
      await db.update(editions).set({ votingStatus: "draft", opensAt: at(2), closesAt: at(5) });
      await saveEditionSchedule({}, scheduleForm({ intent: "remove" }));
      expect(await row()).toMatchObject({
        status: "draft",
        opensAt: null,
        closesAt: null,
        hideResults: false,
        resultsAt: null,
      });
    });

    it("encerrar agora com publicação agendada grava a contagem escolhida", async () => {
      await db.update(editions).set({ closesAt: at(2), countdownMode: "banner" });
      const results = { mode: "schedule", at: local(5) };
      expect(
        await setVotingStatus(id, "closed", { results, countdownMode: "piscando" }),
      ).toMatchObject({ ok: false });
      expect((await row()).status).toBe("open");
      expect(await setVotingStatus(id, "closed", { results, countdownMode: "box" })).toEqual({
        ok: true,
        data: null,
      });
      expect(await row()).toMatchObject({ status: "closed", closesAt: null, hideResults: true });
      const [{ countdownMode }] = await db
        .select({ countdownMode: editions.countdownMode })
        .from(editions)
        .where(eq(editions.id, id));
      expect(countdownMode).toBe("box");
    });
  });

  it("o banco recusa publicação sem ocultar e publicação antes do encerramento", async () => {
    await expect(
      db.update(editions).set({ hideResults: false, resultsAt: at(5) }).where(eq(editions.id, id)),
    ).rejects.toThrow();
    await expect(
      db
        .update(editions)
        .set({ hideResults: true, closesAt: at(10), resultsAt: at(5) })
        .where(eq(editions.id, id)),
    ).rejects.toThrow();
  });

  it("a virada na data torna os resultados públicos sem nenhuma escrita", async () => {
    await db
      .update(editions)
      .set({ votingStatus: "closed", hideResults: true, resultsAt: new Date(Date.now() + 1500) });
    expect((await getActiveEdition())!.resultsPublic).toBe(false);
    // Só o tempo passa: a data de publicação vence e nada é gravado.
    await new Promise((resolve) => setTimeout(resolve, 1800));
    expect((await getActiveEdition())!.resultsPublic).toBe(true);
  });
});

describe("edição inativa", () => {
  it("não abre, não agenda nem publica os resultados", async () => {
    await db.update(editions).set({ isActive: false, votingStatus: "draft" });
    const [{ id }] = await db.select({ id: editions.id }).from(editions);
    const message = "Ative a edição para mexer na votação dela.";

    expect(await setVotingStatus(id, "open")).toMatchObject({ ok: false, message });
    expect(await saveResultsPublication(id, "publish")).toMatchObject({ ok: false, message });
    const form = new FormData();
    form.set("id", String(id));
    form.set("intent", "schedule-open");
    form.set("opensAt", "2099-01-01T10:00");
    form.set("countdownMode", "banner");
    expect(await saveEditionSchedule({}, form)).toMatchObject({ message });

    const [row] = await db.select().from(editions);
    expect(row).toMatchObject({ votingStatus: "draft", opensAt: null });
  });
});
