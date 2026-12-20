import { describe, expect, it } from "vitest";
import {
  announcementText,
  countdownCaption,
  countdownPlan,
  dateLine,
  remaining,
  scheduleSummary, nextTransition } from "./countdown";

const at = (iso: string) => Date.parse(iso);

describe("remaining", () => {
  const target = at("2026-12-20T23:59:00Z");

  it("com mais de 1 dia mostra dias, horas, minutos e segundos", () => {
    const now = target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000;
    expect(remaining(target, now)).toEqual({
      phase: "days",
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    });
  });

  it("exatamente 24 h ainda é fase de dias (1 dia)", () => {
    expect(remaining(target, target - 86400 * 1000)).toMatchObject({ phase: "days", days: 1, hours: 0 });
  });

  it("menos de 24 h entra na fase de horas", () => {
    const r = remaining(target, target - (23 * 3600 + 59 * 60 + 59) * 1000);
    expect(r).toEqual({ phase: "hours", days: 0, hours: 23, minutes: 59, seconds: 59 });
  });

  it("exatamente 1 h ainda não é a última hora", () => {
    expect(remaining(target, target - 3600 * 1000)).toMatchObject({ phase: "hours", hours: 1, minutes: 0 });
  });

  it("abaixo de 1 h é a última hora", () => {
    expect(remaining(target, target - (59 * 60 + 59) * 1000)).toMatchObject({
      phase: "last-hour",
      minutes: 59,
      seconds: 59,
    });
  });

  it("arredonda os segundos para cima e só zera no instante", () => {
    expect(remaining(target, target - 400)).toMatchObject({ phase: "last-hour", seconds: 1 });
    expect(remaining(target, target)).toMatchObject({ phase: "done", seconds: 0 });
    expect(remaining(target, target + 5000)).toMatchObject({ phase: "done", days: 0, minutes: 0 });
  });
});

describe("countdownPlan", () => {
  const closesAt = "2026-12-20T23:59:00.000Z";
  const opensAt = "2026-12-10T12:00:00.000Z";

  it("aberta com prazo conta até encerrar", () => {
    expect(countdownPlan({ votingStatus: "open", opensAt: null, closesAt })).toEqual({
      kind: "closing",
      target: at(closesAt),
    });
  });

  it("rascunho agendado conta até abrir", () => {
    expect(countdownPlan({ votingStatus: "draft", opensAt, closesAt })).toEqual({
      kind: "opening",
      target: at(opensAt),
    });
  });

  it("encerrada com prazo vencido vira 'ended'", () => {
    expect(countdownPlan({ votingStatus: "closed", opensAt: null, closesAt })).toEqual({
      kind: "ended",
      target: at(closesAt),
    });
  });

  it("sem datas relevantes não mostra nada", () => {
    expect(countdownPlan({ votingStatus: "open", opensAt: null, closesAt: null })).toBeNull();
    expect(countdownPlan({ votingStatus: "draft", opensAt: null, closesAt })).toBeNull();
    expect(countdownPlan({ votingStatus: "closed", opensAt: null, closesAt: null })).toBeNull();
  });
});

describe("announcementText", () => {
  it("muda de granularidade conforme a fase", () => {
    expect(announcementText("closing", remaining(1_000_000_000, 1_000_000_000 - (3 * 86400 + 5 * 3600) * 1000))).toBe(
      "Faltam 3 dias e 5 horas para a votação encerrar.",
    );
    expect(announcementText("opening", remaining(1_000_000_000, 1_000_000_000 - (3600 + 60) * 1000))).toBe(
      "Faltam 1 hora e 1 minuto para a votação abrir.",
    );
    expect(announcementText("closing", remaining(1_000_000_000, 1_000_000_000 - 30 * 1000))).toBe(
      "Falta 1 minuto para a votação encerrar.",
    );
  });
});

describe("scheduleSummary", () => {
  // 20/12/2026 23:59 em Brasília = 21/12 02:59 UTC.
  const closesAt = "2026-12-21T02:59:00.000Z";
  const now = new Date("2026-12-10T15:00:00Z");

  it("aberta com prazo", () => {
    expect(scheduleSummary({ votingStatus: "open", opensAt: null, closesAt }, now)).toBe(
      "Encerra em 20/12 às 23:59",
    );
  });

  it("rascunho agendado, com ano quando não é o atual", () => {
    expect(
      scheduleSummary({ votingStatus: "draft", opensAt: "2027-01-05T13:00:00.000Z", closesAt: null }, now),
    ).toBe("Abre em 05/01/2027 às 10:00");
  });

  it("encerrada pelo prazo", () => {
    expect(scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt }, now)).toBe(
      "Encerrada automaticamente em 20/12 às 23:59",
    );
  });

  it("sem agendamento devolve null", () => {
    expect(scheduleSummary({ votingStatus: "open", opensAt: null, closesAt: null }, now)).toBeNull();
  });
});

describe("publicação dos resultados", () => {
  const closesAt = "2026-12-21T02:59:00.000Z"; // 20/12 às 23:59 em Brasília
  const resultsAt = "2026-12-25T23:00:00.000Z"; // 25/12 às 20:00 em Brasília
  const now = new Date("2026-12-10T15:00:00Z");
  const hidden = { hideResults: true, resultsAt: null };
  const scheduled = { hideResults: true, resultsAt };

  it("encerrada, oculta e com publicação futura conta até a publicação", () => {
    expect(countdownPlan({ votingStatus: "closed", opensAt: null, closesAt, ...scheduled })).toEqual({
      kind: "results",
      target: at(resultsAt),
    });
    expect(
      countdownPlan({ votingStatus: "closed", opensAt: null, closesAt: null, ...scheduled }, at(resultsAt) - 1),
    ).toEqual({ kind: "results", target: at(resultsAt) });
  });

  it("publicação já vencida, oculta sem data ou não encerrada não vira 'results'", () => {
    expect(
      countdownPlan({ votingStatus: "closed", opensAt: null, closesAt, ...scheduled }, at(resultsAt)),
    ).toEqual({ kind: "ended", target: at(closesAt) });
    expect(countdownPlan({ votingStatus: "closed", opensAt: null, closesAt, ...hidden })).toEqual({
      kind: "ended",
      target: at(closesAt),
    });
    expect(countdownPlan({ votingStatus: "open", opensAt: null, closesAt, ...scheduled })).toEqual({
      kind: "closing",
      target: at(closesAt),
    });
  });

  it("resumo: resultados agendados e ocultos", () => {
    expect(scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt: null, ...scheduled }, now)).toBe(
      "Resultados agendados para 25/12 às 20:00",
    );
    expect(scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt: null, ...hidden }, now)).toBe(
      null,
    );
    // Encerrada e sem data: a etiqueta do painel já diz que estão ocultos.
    expect(scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt, ...hidden }, now)).toBe(
      "Encerrada automaticamente em 20/12 às 23:59",
    );
    expect(scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt, ...scheduled }, now)).toBe(
      "Encerrada automaticamente em 20/12 às 23:59. Resultados agendados para 25/12 às 20:00",
    );
  });

  it("resumo: publicação já vencida volta ao texto de antes", () => {
    expect(
      scheduleSummary({ votingStatus: "closed", opensAt: null, closesAt, ...scheduled }, new Date("2026-12-26T00:00:00Z")),
    ).toBe("Encerrada automaticamente em 20/12 às 23:59");
  });

  it("resumo: aberta com publicação junto do encerramento ou depois dele", () => {
    expect(
      scheduleSummary({ votingStatus: "open", opensAt: null, closesAt, hideResults: true, resultsAt: closesAt }, now),
    ).toBe("Encerra em 20/12 às 23:59 (junto com a publicação dos resultados)");
    expect(scheduleSummary({ votingStatus: "open", opensAt: null, closesAt, ...scheduled }, now)).toBe(
      "Encerra em 20/12 às 23:59. Resultados agendados para 25/12 às 20:00",
    );
    expect(scheduleSummary({ votingStatus: "open", opensAt: null, closesAt, ...hidden }, now)).toBe(
      "Encerra em 20/12 às 23:59. Resultados ocultos",
    );
  });

  it("resumo: rascunho agendado com encerramento e publicação juntos", () => {
    expect(
      scheduleSummary(
        { votingStatus: "draft", opensAt: "2026-12-15T13:00:00.000Z", closesAt, hideResults: true, resultsAt: closesAt },
        now,
      ),
    ).toBe("Abre em 15/12 às 10:00 e encerra em 20/12 às 23:59 (junto com a publicação dos resultados)");
  });
});

describe("contagem dos resultados (textos)", () => {
  const left = remaining(at("2026-12-25T23:00:00Z"), at("2026-12-23T22:00:00Z"));

  it("legenda, linha da data e frase para leitor de tela", () => {
    expect(countdownCaption("results")).toBe("Os resultados saem em");
    expect(dateLine("results", "25/12/2026 às 20:00")).toBe("Resultados em 25/12/2026 às 20:00");
    expect(announcementText("results", left)).toBe(
      "Faltam 2 dias e 1 hora para os resultados saírem.",
    );
    expect(announcementText("results", { ...left, phase: "done" })).toBe("Os resultados saíram.");
  });
});

describe("nextTransition", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  const edition = (opensAt: string | null, closesAt: string | null, resultsAt: string | null) => ({
    opensAt,
    closesAt,
    resultsAt,
  });

  it("devolve o horário futuro mais próximo entre todas as edições", () => {
    const list = [
      edition(null, "2026-12-22T00:00:00Z", "2026-12-25T00:00:00Z"),
      edition("2026-12-21T00:00:00Z", null, null),
    ];
    expect(nextTransition(list, now)).toBe(Date.parse("2026-12-21T00:00:00Z"));
  });

  it("ignora horários vencidos ou iguais a agora", () => {
    const list = [edition("2026-12-19T00:00:00Z", "2026-12-20T12:00:00Z", null)];
    expect(nextTransition(list, now)).toBeNull();
    expect(nextTransition([], now)).toBeNull();
  });
});
