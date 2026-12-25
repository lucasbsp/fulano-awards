import { describe, expect, it } from "vitest";
import {
  buildCoverOptions,
  coverFields,
  isSquareish,
  KEEP_ID,
  pickCover,
  resolveCoverStyle,
  UPLOAD_ID,
} from "./game-cover-logic";
import type { LinkSuggestion } from "./game-links-logic";

const play: LinkSuggestion = {
  key: 0,
  store: "google_play",
  storeName: "Google Play",
  name: "Jogo",
  coverUrl: "https://play-lh.googleusercontent.com/x",
  coverStyle: "icon",
};
const steam: LinkSuggestion = {
  key: 1,
  store: "steam",
  storeName: "Steam",
  name: "Jogo",
  coverUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg",
  coverStyle: "wide",
};

describe("isSquareish", () => {
  it.each([
    [512, 512, true],
    [400, 500, true], // 0,8
    [500, 400, true], // 1,25
    [399, 500, false],
    [501, 400, false],
    [460, 215, false],
    [0, 0, false],
  ])("%i x %i", (width, height, expected) => {
    expect(isSquareish(width, height)).toBe(expected);
  });
});

describe("buildCoverOptions", () => {
  it("jogo novo sem leitura: só o envio de arquivo", () => {
    const options = buildCoverOptions({ current: null, suggestions: [], steamAppId: null });
    expect(options.map((option) => option.id)).toEqual([UPLOAD_ID]);
  });

  it("uma opção por loja com capa, na ordem, com 'do/da' correto", () => {
    const options = buildCoverOptions({ current: null, suggestions: [play, steam], steamAppId: 620 });
    expect(options.map((option) => option.label)).toEqual([
      "Capa do Google Play",
      "Capa da Steam",
      "Enviar arquivo",
    ]);
  });

  it("link Steam sem leitura traz a capa padrão da Steam (só uma vez)", () => {
    const options = buildCoverOptions({ current: null, suggestions: [], steamAppId: 620 });
    expect(options[0]).toMatchObject({
      kind: "store",
      label: "Capa da Steam",
      url: "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg",
    });
    const withRead = buildCoverOptions({ current: null, suggestions: [steam], steamAppId: 620 });
    expect(withRead.filter((option) => option.label === "Capa da Steam")).toHaveLength(1);
  });

  it("edição começa com 'Manter a atual' e não repete capas iguais", () => {
    const twin = { ...play, key: 5 };
    const options = buildCoverOptions({
      current: { url: "/uploads/covers/a.png", coverStyle: "icon" },
      suggestions: [play, twin],
      steamAppId: null,
    });
    expect(options.map((option) => option.id)).toEqual([KEEP_ID, "store:0", UPLOAD_ID]);
  });
});

describe("pickCover e coverFields", () => {
  const options = buildCoverOptions({
    current: { url: "/uploads/covers/a.png", coverStyle: "wide" },
    suggestions: [play],
    steamAppId: null,
  });

  it("padrão: manter na edição; loja primeiro no cadastro; envio por último", () => {
    expect(pickCover(options, null).kind).toBe("keep");
    expect(pickCover(buildCoverOptions({ current: null, suggestions: [play], steamAppId: null }), null).id).toBe("store:0");
    expect(pickCover(buildCoverOptions({ current: null, suggestions: [], steamAppId: null }), null).id).toBe(UPLOAD_ID);
  });

  it("respeita a escolha enquanto ela existir", () => {
    expect(pickCover(options, UPLOAD_ID).id).toBe(UPLOAD_ID);
    expect(pickCover(options, "store:99").kind).toBe("keep");
  });

  it("monta coverSource e coverUrl", () => {
    expect(coverFields(pickCover(options, "store:0"))).toEqual({
      coverSource: "store",
      coverUrl: "https://play-lh.googleusercontent.com/x",
    });
    expect(coverFields(pickCover(options, KEEP_ID))).toEqual({ coverSource: "keep", coverUrl: "" });
    expect(coverFields(pickCover(options, UPLOAD_ID))).toEqual({ coverSource: "upload", coverUrl: "" });
  });
});

describe("resolveCoverStyle", () => {
  const [keep, store, upload] = buildCoverOptions({
    current: { url: "/uploads/covers/a.png", coverStyle: "wide" },
    suggestions: [play],
    steamAppId: null,
  });

  it("a escolha manual vence tudo", () => {
    expect(resolveCoverStyle({ manual: "wide", option: store, squareImage: true })).toEqual({ style: "wide", auto: false });
    expect(resolveCoverStyle({ manual: "icon", option: upload, squareImage: false })).toEqual({ style: "icon", auto: false });
  });

  it("imagem quadrada vira ícone sozinha, sem manual", () => {
    expect(resolveCoverStyle({ manual: null, option: upload, squareImage: true })).toEqual({ style: "icon", auto: true });
  });

  it("capa mantida respeita o formato salvo", () => {
    expect(resolveCoverStyle({ manual: null, option: keep, squareImage: true })).toEqual({ style: "wide", auto: false });
  });

  it("usa o formato da loja e depois 'wide'", () => {
    expect(resolveCoverStyle({ manual: null, option: store, squareImage: false })).toEqual({ style: "icon", auto: false });
    expect(resolveCoverStyle({ manual: null, option: upload, squareImage: false })).toEqual({ style: "wide", auto: false });
  });
});
