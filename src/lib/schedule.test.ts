import { describe, expect, it } from "vitest";
import {
  effectiveStatus,
  formatBrasilia,
  parseBrasiliaLocal,
  resultsArePublic,
  toBrasiliaLocal,
} from "./schedule";
import { reopenSchema } from "./validation";

describe("fuso de Brasília", () => {
  it("converte Brasília para UTC, inclusive a virada de dia", () => {
    expect(parseBrasiliaLocal("2026-12-20T23:59")?.toISOString()).toBe("2026-12-21T02:59:00.000Z");
    expect(parseBrasiliaLocal("2026-12-20T00:00")?.toISOString()).toBe("2026-12-20T03:00:00.000Z");
    expect(parseBrasiliaLocal("2026-12-31T23:30")?.toISOString()).toBe("2027-01-01T02:30:00.000Z");
  });

  it("faz o caminho inverso", () => {
    expect(toBrasiliaLocal(new Date("2026-12-21T02:59:00.000Z"))).toBe("2026-12-20T23:59");
    expect(toBrasiliaLocal(new Date("2026-01-01T02:00:00.000Z"))).toBe("2025-12-31T23:00");
  });

  it("recusa formato e datas inexistentes", () => {
    for (const value of ["", "20/12/2026", "2026-12-20", "2026-02-30T10:00", "2026-12-20T25:00"]) {
      expect(parseBrasiliaLocal(value)).toBeNull();
    }
  });

  it("formata em PT-BR, com ou sem o aviso do fuso", () => {
    const date = new Date("2026-12-21T02:59:00.000Z");
    expect(formatBrasilia(date)).toBe("20/12/2026 às 23:59");
  });
});

describe("effectiveStatus", () => {
  const now = new Date("2026-06-10T12:00:00Z");
  const before = new Date("2026-06-09T12:00:00Z");
  const after = new Date("2026-06-11T12:00:00Z");

  it("sem agendamento, vale o status gravado", () => {
    for (const status of ["draft", "open", "closed"] as const) {
      expect(effectiveStatus(status, null, null, now)).toBe(status);
    }
  });

  it("antes de abrir continua rascunho", () => {
    expect(effectiveStatus("draft", after, null, now)).toBe("draft");
  });

  it("abre sozinha quando chega a hora", () => {
    expect(effectiveStatus("draft", before, null, now)).toBe("open");
    expect(effectiveStatus("draft", before, after, now)).toBe("open");
    expect(effectiveStatus("draft", now, null, now)).toBe("open");
  });

  it("encerra sozinha depois do prazo", () => {
    expect(effectiveStatus("open", null, after, now)).toBe("open");
    expect(effectiveStatus("open", null, before, now)).toBe("closed");
    expect(effectiveStatus("open", null, now, now)).toBe("closed");
    // Rascunho agendado cujo prazo também já passou.
    expect(effectiveStatus("draft", before, before, now)).toBe("closed");
  });

  it("rascunho sem abertura agendada não abre sozinho", () => {
    expect(effectiveStatus("draft", null, before, now)).toBe("draft");
  });

  it("encerrada gravada continua encerrada", () => {
    expect(effectiveStatus("closed", before, after, now)).toBe("closed");
  });
});

describe("validação ao reabrir", () => {
  it("reabrir com novo prazo exige data futura", () => {
    expect(reopenSchema.safeParse({}).success).toBe(true);
    expect(reopenSchema.safeParse({ reopen: "no-deadline" }).success).toBe(true);
    expect(reopenSchema.safeParse({ reopen: "new-deadline" }).success).toBe(false);
    expect(reopenSchema.safeParse({ reopen: "new-deadline", closesAt: "2020-01-01T10:00" }).success).toBe(false);
    expect(reopenSchema.safeParse({ reopen: "new-deadline", closesAt: "2999-01-01T10:00" }).success).toBe(true);
  });
});

describe("resultsArePublic", () => {
  const now = new Date("2026-06-10T12:00:00Z");
  const before = new Date("2026-06-09T12:00:00Z");
  const after = new Date("2026-06-11T12:00:00Z");

  it("só vale com a votação encerrada", () => {
    for (const status of ["draft", "open"] as const) {
      expect(resultsArePublic({ status, hideResults: false, resultsAt: null }, now)).toBe(false);
      expect(resultsArePublic({ status, hideResults: true, resultsAt: before }, now)).toBe(false);
    }
  });

  it("encerrada sem ocultar é pública (padrão de sempre)", () => {
    expect(resultsArePublic({ status: "closed", hideResults: false, resultsAt: null }, now)).toBe(true);
  });

  it("oculta sem data fica oculta até o admin publicar", () => {
    expect(resultsArePublic({ status: "closed", hideResults: true, resultsAt: null }, now)).toBe(false);
  });

  it("oculta com data futura fica oculta; com data passada já é pública", () => {
    expect(resultsArePublic({ status: "closed", hideResults: true, resultsAt: after }, now)).toBe(false);
    expect(resultsArePublic({ status: "closed", hideResults: true, resultsAt: before }, now)).toBe(true);
  });

  it("no mesmo instante da data, já é pública (<=)", () => {
    expect(resultsArePublic({ status: "closed", hideResults: true, resultsAt: now }, now)).toBe(true);
  });
});
