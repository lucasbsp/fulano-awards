import { describe, expect, it } from "vitest";
import { closedNotice, lockedMessage, previewNotice, showResultsTabs } from "./results-view";

const base = {
  votingStatus: "closed" as const,
  resultsPublic: false,
  resultsAt: null as string | null,
  serverNow: "2026-12-20T12:00:00.000Z",
  countdownMode: "none" as "none" | "banner" | "box",
};
const published = { ...base, resultsPublic: true };
const scheduled = { ...base, resultsAt: "2026-12-25T23:00:00.000Z" }; // 20:00 em Brasília
const open = { ...base, votingStatus: "open" as const, resultsAt: scheduled.resultsAt };

describe("showResultsTabs", () => {
  it("visitante só com resultados públicos", () => {
    expect(showResultsTabs(published, false)).toBe(true);
    expect(showResultsTabs(base, false)).toBe(false);
    expect(showResultsTabs(scheduled, false)).toBe(false);
    expect(showResultsTabs(open, false)).toBe(false);
    expect(showResultsTabs(null, false)).toBe(false);
  });

  it("admin vê com a votação encerrada, como antes", () => {
    expect(showResultsTabs(base, true)).toBe(true);
    expect(showResultsTabs(scheduled, true)).toBe(true);
    expect(showResultsTabs(open, true)).toBe(false);
  });
});

describe("closedNotice", () => {
  it("públicos: com link", () => {
    expect(closedNotice(published)).toEqual({ text: "A votação foi encerrada.", link: true });
  });

  it("agendados: sem repetir a data da contagem e sem link", () => {
    expect(closedNotice(scheduled)).toEqual({
      text: "A votação foi encerrada.",
      link: false,
    });
  });

  it("ocultos: em breve e sem link", () => {
    expect(closedNotice(base)).toEqual({
      text: "A votação foi encerrada. Os resultados serão divulgados em breve.",
      link: false,
    });
  });
});

describe("lockedMessage", () => {
  it("votação não encerrada não revela a data", () => {
    expect(lockedMessage("not-closed", open)).toBe(
      "Os resultados serão publicados quando a votação encerrar.",
    );
  });

  it("agendados e ocultos", () => {
    expect(lockedMessage("scheduled", scheduled)).toBe(
      "Os resultados serão divulgados em 25/12/2026 às 20:00.",
    );
    expect(lockedMessage("scheduled", { ...scheduled, countdownMode: "box" })).toBe(
      "A votação foi encerrada.",
    );
    expect(lockedMessage("hidden", base)).toBe(
      "Os resultados ainda não foram divulgados. Volte em breve.",
    );
  });
});

describe("previewNotice", () => {
  const prefix = "Prévia visível só para administradores:";

  it("varia com o estado e some quando os resultados são públicos", () => {
    expect(previewNotice(open)).toBe(`${prefix} a votação não foi encerrada.`);
    expect(previewNotice(base)).toBe(`${prefix} os resultados ainda não foram publicados.`);
    expect(previewNotice(scheduled)).toBe(
      `${prefix} os resultados serão publicados em 25/12 às 20:00.`,
    );
    expect(previewNotice(published)).toBeNull();
  });
});

describe("revelação ao vivo", () => {
  const closed = {
    votingStatus: "closed" as const,
    resultsPublic: false,
    resultsAt: null,
    serverNow: "2026-12-26T00:00:00.000Z",
  };

  it("mostra as abas e o aviso com link para o público", () => {
    expect(showResultsTabs(closed, false)).toBe(false);
    expect(showResultsTabs(closed, false, true)).toBe(true);
    expect(closedNotice(closed, true)).toMatchObject({ link: true });
  });
});
