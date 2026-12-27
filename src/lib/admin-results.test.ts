import { describe, expect, it } from "vitest";
import {
  configuredResultsMode,
  preselectedResultsMode,
  reopenResultsWarning,
  resultsState,
} from "./admin-results";
import { hasSchedule, publishesWithClosing, scheduleSummary } from "./countdown";

const now = new Date("2026-12-20T12:00:00Z");
const later = "2026-12-25T23:00:00.000Z"; // 25/12 às 20:00 em Brasília

describe("painel: publicação dos resultados", () => {
  it("situação da edição encerrada", () => {
    expect(resultsState({ resultsPublic: true, resultsAt: null })).toBe("public");
    expect(resultsState({ resultsPublic: false, resultsAt: later })).toBe("scheduled");
    expect(resultsState({ resultsPublic: false, resultsAt: null })).toBe("hidden");
  });

  it("opção configurada", () => {
    expect(configuredResultsMode({ hideResults: false, resultsAt: null }, now)).toBe("publish");
    expect(configuredResultsMode({ hideResults: true, resultsAt: null }, now)).toBe("hidden");
    expect(configuredResultsMode({ hideResults: true, resultsAt: later }, now)).toBe("schedule");
    expect(
      configuredResultsMode({ hideResults: true, resultsAt: "2026-12-01T00:00:00.000Z" }, now),
    ).toBe("publish");
  });

  it("opção marcada: ocultos se nada foi escolhido", () => {
    const none = { hideResults: false, resultsAt: null, closesAt: null };
    expect(preselectedResultsMode(none, now)).toBe("hidden");
    // Com encerramento agendado, "publicar ao encerrar" foi uma escolha.
    expect(preselectedResultsMode({ ...none, closesAt: later }, now)).toBe("publish");
    expect(preselectedResultsMode({ ...none, hideResults: true, resultsAt: later }, now)).toBe(
      "schedule",
    );
  });

  it("aviso de reabrir só com publicação pendente", () => {
    const base = { votingStatus: "closed" as const, hideResults: true, resultsPublic: false };
    expect(reopenResultsWarning({ ...base, resultsAt: later }, now)).toContain(
      "(25/12 às 20:00) será removida",
    );
    expect(reopenResultsWarning({ ...base, resultsAt: null }, now)).toContain("ocultos");
    expect(reopenResultsWarning({ ...base, resultsAt: null, resultsPublic: true }, now)).toBeNull();
    expect(
      reopenResultsWarning({ ...base, resultsAt: null, votingStatus: "draft" }, now),
    ).toBeNull();
  });

  it("só há o que alterar com abertura (rascunho) ou encerramento (aberta) agendado", () => {
    const base = { opensAt: null, closesAt: later };
    expect(hasSchedule({ ...base, votingStatus: "open" })).toBe(true);
    expect(hasSchedule({ ...base, votingStatus: "draft" })).toBe(false);
    expect(hasSchedule({ ...base, votingStatus: "draft", opensAt: later })).toBe(true);
    expect(hasSchedule({ ...base, votingStatus: "closed" })).toBe(false);
  });

  it("encerramento junto com os resultados; rascunho sem abertura não perde o resumo", () => {
    const edition = {
      votingStatus: "open" as const,
      opensAt: null,
      closesAt: later,
      hideResults: true,
      resultsAt: later,
    };
    expect(publishesWithClosing(edition)).toBe(true);
    expect(scheduleSummary(edition, now)).toBe(
      "Encerra em 25/12 às 20:00 (junto com a publicação dos resultados)",
    );
    const draft = { ...edition, votingStatus: "draft" as const };
    expect(publishesWithClosing(draft)).toBe(false);
    expect(scheduleSummary(draft, now)).toBe("Resultados agendados para 25/12 às 20:00");
  });
});
