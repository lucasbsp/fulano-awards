import { describe, expect, it } from "vitest";
import { announcementText, countdownPlan, remaining, scheduleSummary } from "./countdown";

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
