import { describe, expect, it } from "vitest";
import {
  buildCsv,
  buildResultsCsv,
  buildResultsGroups,
  escapeCsvCell,
  formatPercent,
  resultsFileName,
} from "./csv";

const BOM = String.fromCharCode(0xfeff);

describe("formatPercent", () => {
  it("usa uma casa e vírgula decimal", () => {
    expect(formatPercent(0)).toBe("0,0");
    expect(formatPercent(100 / 3)).toBe("33,3");
    expect(formatPercent(100)).toBe("100,0");
  });
});

describe("escapeCsvCell", () => {
  it.each(["=1+1", "+55", "-2", "@cmd", "\tx"])(
    "neutraliza fórmula em %j",
    (value) => {
      expect(escapeCsvCell(value)).toBe(`'${value}`);
    },
  );

  it("coloca aspas quando há separador, aspas ou quebra de linha", () => {
    expect(escapeCsvCell("a;b")).toBe('"a;b"');
    expect(escapeCsvCell('o "melhor"')).toBe('"o ""melhor"""');
    expect(escapeCsvCell("a\nb")).toBe('"a\nb"');
    expect(escapeCsvCell('=HYPERLINK("x";"y")')).toBe(
      `"'=HYPERLINK(""x"";""y"")"`,
    );
  });

  it("não altera texto comum", () => {
    expect(escapeCsvCell("Portal 2: edição")).toBe("Portal 2: edição");
  });
});

describe("buildCsv", () => {
  it("começa com BOM e usa ; e CRLF", () => {
    expect(
      buildCsv([
        ["a", "b"],
        ["c", "d"],
      ]),
    ).toBe(`${BOM}a;b\r\nc;d\r\n`);
  });
});

const edition = {
  name: "Fulano Awards",
  year: 2026,
  votingStatus: "open" as const,
};
const closedEdition = { ...edition, votingStatus: "closed" as const };
// 01/12/2026 15:30 UTC = 12:30 em Brasília
const at = new Date("2026-12-01T15:30:00Z");
const row = { imageUrl: "", coverStyle: "wide" as const, isWinner: false };
const categories = [
  {
    categoryId: 1,
    name: "Jogo do Ano",
    totalVotes: 3,
    rows: [
      {
        ...row,
        gameId: 1,
        name: "Hades",
        votes: 3,
        percent: 100,
        isWinner: true,
      },
      { ...row, gameId: 2, name: "=Celeste", votes: 0, percent: 0 },
    ],
  },
  { categoryId: 2, name: "Sem indicados", totalVotes: 0, rows: [] },
];

describe("buildResultsGroups", () => {
  it("agrupa por categoria, sem o apóstrofo do arquivo e sem grupos vazios", () => {
    expect(buildResultsGroups(edition, categories, at)).toEqual([
      [
        [
          "Fulano Awards",
          "2026",
          "Jogo do Ano",
          "Hades",
          "3",
          "100,0",
          "Parcial",
          "01/12/2026 12:30",
        ],
        [
          "Fulano Awards",
          "2026",
          "Jogo do Ano",
          "=Celeste",
          "0",
          "0,0",
          "Parcial",
          "01/12/2026 12:30",
        ],
      ],
    ]);
  });
});

describe("buildResultsCsv", () => {
  const header = `${BOM}Edição;Ano;Categoria;Jogo;Votos;Percentual;Situação;Gerado em\r\n`;

  it("gera uma linha por jogo, inclusive sem votos", () => {
    expect(buildResultsCsv(edition, categories, at)).toBe(
      header +
        "Fulano Awards;2026;Jogo do Ano;Hades;3;100,0;Parcial;01/12/2026 12:30\r\n" +
        "Fulano Awards;2026;Jogo do Ano;'=Celeste;0;0,0;Parcial;01/12/2026 12:30\r\n",
    );
  });

  it("votação encerrada marca a situação como Encerrada", () => {
    expect(buildResultsCsv(closedEdition, categories, at)).toContain(
      ";Encerrada;01/12/2026 12:30\r\n",
    );
  });

  it("sem indicados, gera só o cabeçalho", () => {
    expect(buildResultsCsv(edition, [], at)).toBe(header);
  });
});

describe("resultsFileName", () => {
  it.each([
    ["Fulano Awards", "fulano-awards-2026-resultados.csv"],
    ["Prêmio Fulano 2026", "premio-fulano-2026-resultados.csv"],
    ["!!!", "edicao-2026-resultados.csv"],
  ])("monta o nome a partir de %j quando encerrada", (name, expected) => {
    expect(resultsFileName({ name, year: 2026, votingStatus: "closed" })).toBe(
      expected,
    );
  });

  it.each(["draft", "open"] as const)(
    "ganha o prefixo parcial- em %s",
    (votingStatus) => {
      expect(
        resultsFileName({ name: "Fulano Awards", year: 2026, votingStatus }),
      ).toBe("parcial-fulano-awards-2026-resultados.csv");
    },
  );
});
