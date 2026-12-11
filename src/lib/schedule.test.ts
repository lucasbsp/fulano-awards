import { describe, expect, it } from "vitest";
import {
  effectiveStatus,
  formatBrasilia,
  parseBrasiliaLocal,
  toBrasiliaLocal,
} from "./schedule";
import { buildScheduleSchema, reopenSchema } from "./validation";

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

describe("validação do agendamento", () => {
  const now = () => new Date("2026-06-10T12:00:00Z");
  const schema = buildScheduleSchema(now);
  const base = { id: "1", opensAt: "", closesAt: "", countdownMode: "banner" };

  it("aceita datas opcionais", () => {
    const parsed = schema.safeParse(base);
    expect(parsed.success && parsed.data.opensAt).toBeNull();
    const both = schema.safeParse({ ...base, opensAt: "2026-06-11T10:00", closesAt: "2026-06-12T10:00" });
    expect(both.success && both.data.closesAt?.toISOString()).toBe("2026-06-12T13:00:00.000Z");
  });

  it("exige encerramento depois da abertura e no futuro", () => {
    const order = schema.safeParse({ ...base, opensAt: "2026-06-12T10:00", closesAt: "2026-06-11T10:00" });
    expect(!order.success && order.error.issues[0].message).toBe(
      "O encerramento precisa ser depois da abertura.",
    );
    const past = schema.safeParse({ ...base, closesAt: "2026-06-10T08:00" });
    expect(!past.success && past.error.issues[0].message).toBe("Informe uma data e hora no futuro.");
  });

  it("recusa data inválida e modo de contagem desconhecido", () => {
    expect(schema.safeParse({ ...base, closesAt: "amanhã" }).success).toBe(false);
    expect(schema.safeParse({ ...base, countdownMode: "x" }).success).toBe(false);
  });

  it("reabrir com novo prazo exige data futura", () => {
    expect(reopenSchema.safeParse({}).success).toBe(true);
    expect(reopenSchema.safeParse({ reopen: "no-deadline" }).success).toBe(true);
    expect(reopenSchema.safeParse({ reopen: "new-deadline" }).success).toBe(false);
    expect(reopenSchema.safeParse({ reopen: "new-deadline", closesAt: "2020-01-01T10:00" }).success).toBe(false);
    expect(reopenSchema.safeParse({ reopen: "new-deadline", closesAt: "2999-01-01T10:00" }).success).toBe(true);
  });
});
