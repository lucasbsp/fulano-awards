import { describe, expect, it } from "vitest";
import {
  planSchedule,
  type PlanScheduleInput,
  type ScheduleResolution,
} from "./results-schedule";

const now = new Date("2026-06-10T12:00:00Z");
const HOUR = 3_600_000;
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);

function plan(overrides: Partial<PlanScheduleInput>) {
  return planSchedule({
    status: "open",
    opensAt: null,
    closesAt: null,
    resultsMode: "publish",
    resultsAt: null,
    now,
    ...overrides,
  });
}

describe("planSchedule: sem publicação agendada (regra 1)", () => {
  it("publish grava hide_results false e results_at nulo", () => {
    expect(plan({ closesAt: at(5) })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: at(5),
      hideResults: false,
      resultsAt: null,
    });
  });

  it("hidden grava hide_results true e results_at nulo, com ou sem encerramento", () => {
    expect(plan({ resultsMode: "hidden" })).toMatchObject({
      ok: true,
      closesAt: null,
      hideResults: true,
      resultsAt: null,
    });
    expect(plan({ resultsMode: "hidden", closesAt: at(5) })).toMatchObject({
      ok: true,
      closesAt: at(5),
      hideResults: true,
      resultsAt: null,
    });
  });

  it("ignora a data digitada quando o modo não é schedule", () => {
    expect(plan({ resultsMode: "publish", resultsAt: at(-50) })).toMatchObject({
      ok: true,
      hideResults: false,
      resultsAt: null,
    });
    expect(plan({ resultsMode: "hidden", resultsAt: at(3), closesAt: at(5) })).toMatchObject({
      ok: true,
      resultsAt: null,
    });
  });

  it("mantém as validações de A e E: encerramento no passado e antes da abertura", () => {
    expect(plan({ closesAt: at(-1) })).toEqual({
      fieldErrors: { closesAt: "Informe uma data e hora no futuro." },
    });
    expect(plan({ status: "draft", opensAt: at(10), closesAt: at(5) })).toEqual({
      fieldErrors: { closesAt: "O encerramento precisa ser depois da abertura." },
    });
  });
});

describe("planSchedule: R sem E (regra 2)", () => {
  it("sem resolução devolve o conflito closing-missing", () => {
    expect(plan({ resultsMode: "schedule", resultsAt: at(5) })).toEqual({
      conflict: "closing-missing",
      closesAt: null,
      resultsAt: at(5),
    });
  });

  it("close-with-results grava E = R de verdade", () => {
    expect(
      plan({ resultsMode: "schedule", resultsAt: at(5), resolution: "close-with-results" }),
    ).toEqual({ ok: true, opensAt: null, closesAt: at(5), hideResults: true, resultsAt: at(5) });
  });

  it.each<ScheduleResolution>(["close-at-results", "results-at-close"])(
    "recusa a resolução %s, que não serve a esse conflito",
    (resolution) => {
      const result = plan({ resultsMode: "schedule", resultsAt: at(5), resolution });
      expect(result).toMatchObject({ fieldErrors: { resolution: expect.stringContaining("publicação dos resultados") } });
    },
  );

  it("em rascunho sem abertura o conflito também aparece e a resolução grava E", () => {
    const base = { status: "draft" as const, resultsMode: "schedule" as const, resultsAt: at(5) };
    expect(plan(base)).toMatchObject({ conflict: "closing-missing" });
    expect(plan({ ...base, resolution: "close-with-results" })).toMatchObject({
      ok: true,
      opensAt: null,
      closesAt: at(5),
    });
  });

  it("em rascunho com abertura, E derivado de R precisa ser depois de A", () => {
    const base = {
      status: "draft" as const,
      opensAt: at(2),
      resultsMode: "schedule" as const,
      resolution: "close-with-results" as const,
    };
    expect(plan({ ...base, resultsAt: at(5) })).toMatchObject({ ok: true, opensAt: at(2), closesAt: at(5) });
    expect(plan({ ...base, resultsAt: at(1) })).toEqual({
      fieldErrors: { opensAt: "A abertura precisa ser antes da publicação dos resultados." },
    });
    // A = R também não serve: encerrar no instante em que abre.
    expect(plan({ ...base, resultsAt: at(2) })).toEqual({
      fieldErrors: { opensAt: "A abertura precisa ser antes da publicação dos resultados." },
    });
  });
});

describe("planSchedule: R antes de E (regra 3)", () => {
  const base = { resultsMode: "schedule" as const, closesAt: at(10), resultsAt: at(4) };

  it("sem resolução devolve o conflito com as duas datas", () => {
    expect(plan(base)).toEqual({
      conflict: "results-before-closing",
      closesAt: at(10),
      resultsAt: at(4),
    });
  });

  it("close-at-results antecipa o encerramento para R", () => {
    expect(plan({ ...base, resolution: "close-at-results" })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: at(4),
      hideResults: true,
      resultsAt: at(4),
    });
  });

  it("results-at-close adia a publicação para E", () => {
    expect(plan({ ...base, resolution: "results-at-close" })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: at(10),
      hideResults: true,
      resultsAt: at(10),
    });
  });

  it("recusa close-with-results, que não serve a esse conflito", () => {
    expect(plan({ ...base, resolution: "close-with-results" })).toMatchObject({
      fieldErrors: { resolution: expect.any(String) },
    });
  });

  it("close-at-results com A depois de R usa a mensagem da publicação dos resultados", () => {
    expect(
      plan({ ...base, status: "draft", opensAt: at(6), resolution: "close-at-results" }),
    ).toEqual({
      fieldErrors: { opensAt: "A abertura precisa ser antes da publicação dos resultados." },
    });
  });

  it("results-at-close com A depois de E mantém a mensagem do encerramento", () => {
    expect(
      plan({ ...base, status: "draft", opensAt: at(11), resolution: "results-at-close" }),
    ).toEqual({ fieldErrors: { closesAt: "O encerramento precisa ser depois da abertura." } });
  });

  it("E antes de A tem prioridade sobre perguntar do conflito", () => {
    expect(plan({ ...base, status: "draft", opensAt: at(11) })).toEqual({
      fieldErrors: { closesAt: "O encerramento precisa ser depois da abertura." },
    });
  });
});

describe("planSchedule: R = E e R > E (regras 4 e 5)", () => {
  it("R = E é aceito sem aviso, como duas datas independentes", () => {
    expect(plan({ resultsMode: "schedule", closesAt: at(5), resultsAt: at(5) })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: at(5),
      hideResults: true,
      resultsAt: at(5),
    });
  });

  it("R > E é aceito sem aviso", () => {
    expect(plan({ resultsMode: "schedule", closesAt: at(5), resultsAt: at(9) })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: at(5),
      hideResults: true,
      resultsAt: at(9),
    });
  });

  it("uma resolução enviada sem conflito é ignorada", () => {
    expect(
      plan({
        resultsMode: "schedule",
        closesAt: at(5),
        resultsAt: at(9),
        resolution: "close-at-results",
      }),
    ).toMatchObject({ ok: true, closesAt: at(5), resultsAt: at(9) });
  });
});

describe("planSchedule: datas no passado e obrigatórias (regra 6)", () => {
  it("R no passado ou agora é erro de campo", () => {
    for (const resultsAt of [at(-1), now]) {
      expect(plan({ resultsMode: "schedule", closesAt: at(5), resultsAt })).toEqual({
        fieldErrors: { resultsAt: "Informe uma data e hora no futuro." },
      });
    }
  });

  it("R no passado vence qualquer resolução", () => {
    expect(
      plan({ resultsMode: "schedule", resultsAt: at(-1), resolution: "close-with-results" }),
    ).toEqual({ fieldErrors: { resultsAt: "Informe uma data e hora no futuro." } });
  });

  it("modo schedule sem data pede a data da publicação dos resultados", () => {
    expect(plan({ resultsMode: "schedule", closesAt: at(5) })).toEqual({
      fieldErrors: { resultsAt: "Informe a data e hora da publicação dos resultados." },
    });
  });

  it("junta os erros de abertura, encerramento e publicação dos resultados", () => {
    const result = plan({
      status: "draft",
      opensAt: at(-3),
      closesAt: at(-2),
      resultsMode: "schedule",
      resultsAt: at(-1),
    });
    expect(result).toMatchObject({
      fieldErrors: {
        opensAt: expect.any(String),
        closesAt: expect.any(String),
        resultsAt: expect.any(String),
      },
    });
  });
});

describe("planSchedule: A e status (regras 7 a 10)", () => {
  it("rascunho com A antes de E e R depois de E grava tudo", () => {
    expect(
      plan({
        status: "draft",
        opensAt: at(1),
        closesAt: at(5),
        resultsMode: "schedule",
        resultsAt: at(8),
      }),
    ).toEqual({ ok: true, opensAt: at(1), closesAt: at(5), hideResults: true, resultsAt: at(8) });
  });

  it("rascunho: abertura no passado é erro", () => {
    expect(plan({ status: "draft", opensAt: at(-1) })).toEqual({
      fieldErrors: { opensAt: "Informe uma data e hora no futuro." },
    });
  });

  it("votação aberta ignora a abertura digitada", () => {
    expect(plan({ status: "open", opensAt: at(5), closesAt: at(10) })).toMatchObject({
      ok: true,
      opensAt: null,
    });
  });

  it("edição encerrada: não mexe no prazo nem na publicação dos resultados", () => {
    expect(plan({ status: "closed" })).toEqual({
      ok: true,
      opensAt: null,
      closesAt: null,
      hideResults: undefined,
      resultsAt: undefined,
    });
    expect(plan({ status: "closed", resultsMode: "hidden" })).toMatchObject({
      ok: true,
      hideResults: undefined,
      resultsAt: undefined,
    });
  });

  it("edição encerrada: prazo novo pede para reabrir", () => {
    expect(plan({ status: "closed", closesAt: at(5) })).toEqual({
      fieldErrors: { closesAt: "Reabra a votação para definir um novo prazo." },
    });
  });

  it("edição encerrada: data de publicação dos resultados é erro claro", () => {
    const result = plan({ status: "closed", resultsMode: "schedule", resultsAt: at(5) });
    expect(result).toMatchObject({
      fieldErrors: { resultsAt: expect.stringContaining("publicação dos resultados") },
    });
  });

  it("edição aberta: hide_results e results_at valem para quando encerrar", () => {
    expect(plan({ status: "open", resultsMode: "hidden" })).toMatchObject({
      ok: true,
      hideResults: true,
      resultsAt: null,
    });
  });
});
