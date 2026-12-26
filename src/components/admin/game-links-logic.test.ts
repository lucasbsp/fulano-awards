import { describe, expect, it } from "vitest";
import type { GameLinkLookupDTO } from "@/lib/types";
import {
  addLink,
  collectSuggestions,
  currentLookup,
  filledLinks,
  hasDuplicate,
  initLinks,
  linkErrorKey,
  linkInfo,
  type LookupEntry,
  MAX_LINKS,
  noticeForLookup,
  primaryIndex,
  removeLink,
  setLinkUrl,
  setPrimaryLink,
  steamAppIdOf,
  suggestedNames,
  unavailableText,
} from "./game-links-logic";

const dto = (partial: Partial<GameLinkLookupDTO> = {}): GameLinkLookupDTO => ({
  store: "google_play",
  storeName: "Google Play",
  url: "https://play.google.com/store/apps/details?id=com.a.b",
  externalId: "com.a.b",
  automatic: true,
  suggestion: { name: "Jogo", coverUrl: "https://play-lh.googleusercontent.com/x", coverStyle: "icon" },
  notice: null,
  duplicate: null,
  sameName: null,
  ...partial,
});
const done = (url: string, value: GameLinkLookupDTO): LookupEntry => ({ url, status: "done", dto: value });

describe("lista de links", () => {
  it("começa com uma linha vazia ou com os links salvos (limitados a 8)", () => {
    expect(initLinks([]).rows).toEqual([{ key: 0, url: "" }]);
    const state = initLinks(["a", "b"]);
    expect(state.rows.map((row) => row.url)).toEqual(["a", "b"]);
    expect(primaryIndex(state)).toBe(0);
    expect(initLinks(Array.from({ length: 12 }, (_, i) => `l${i}`)).rows).toHaveLength(MAX_LINKS);
  });

  it("adiciona até o limite de 8", () => {
    let state = initLinks([]);
    for (let i = 0; i < 20; i++) state = addLink(state);
    expect(state.rows).toHaveLength(MAX_LINKS);
    expect(new Set(state.rows.map((row) => row.key)).size).toBe(MAX_LINKS);
  });

  it("remover a principal passa o posto para a primeira restante", () => {
    let state = initLinks(["a", "b", "c"]);
    state = setPrimaryLink(state, 1);
    expect(primaryIndex(state)).toBe(1);
    state = removeLink(state, 1);
    expect(state.rows.map((row) => row.url)).toEqual(["a", "c"]);
    expect(primaryIndex(state)).toBe(0);
  });

  it("remover outra linha preserva a principal (o índice acompanha a posição)", () => {
    let state = initLinks(["a", "b", "c"]);
    state = setPrimaryLink(state, 2);
    state = removeLink(state, 0);
    expect(primaryIndex(state)).toBe(1);
  });

  it("remover a única linha deixa uma linha vazia", () => {
    const state = removeLink(initLinks(["a"]), 0);
    expect(state.rows).toHaveLength(1);
    expect(state.rows[0].url).toBe("");
    expect(primaryIndex(state)).toBe(0);
  });

  it("atualiza o texto, ignora chaves inexistentes e conta linhas preenchidas", () => {
    let state = initLinks(["a", ""]);
    state = setLinkUrl(state, 1, "  b ");
    expect(filledLinks(state)).toBe(2);
    expect(setPrimaryLink(state, 99)).toBe(state);
    expect(removeLink(state, 99)).toBe(state);
  });

  it("chave de erro por posição", () => {
    expect(linkErrorKey(2)).toBe("link-2");
  });
});

describe("linkInfo", () => {
  it("vazio ou inválido: selo Loja, sem busca", () => {
    for (const text of ["", "   ", "isso não é link"]) {
      expect(linkInfo(text)).toEqual({
        badge: { label: "Loja", known: false },
        store: null,
        canLookup: false,
        staticNotice: null,
      });
    }
  });

  it("loja com leitura automática habilita a busca", () => {
    const info = linkInfo("https://store.steampowered.com/app/620/Portal_2/");
    expect(info.badge).toEqual({ label: "Steam", known: true });
    expect(info.canLookup).toBe(true);
    expect(info.staticNotice).toBeNull();
  });

  it("loja manual: sem busca e com aviso", () => {
    const info = linkInfo("https://store.playstation.com/pt-br/concept/10000000");
    expect(info.badge.label).toBe("PlayStation Store");
    expect(info.canLookup).toBe(false);
    expect(info.staticNotice).toBe(
      "A PlayStation Store não tem leitura automática. O link será salvo do mesmo jeito.",
    );
  });

  it("host desconhecido vira Outro link", () => {
    const info = linkInfo("https://exemplo.com/jogo");
    expect(info.badge.label).toBe("Outro link");
    expect(info.canLookup).toBe(false);
    expect(info.staticNotice).toContain("não tem leitura automática");
  });

  it("Nintendo fora de /store/products/ mostra aviso manual, não 'não reconhecido'", () => {
    const info = linkInfo("https://www.nintendo.com/pt-br/games/detail/jogo/");
    expect(info.canLookup).toBe(false);
    expect(info.staticNotice).toContain("Nintendo");
    expect(info.staticNotice).not.toContain("não reconhecido");
  });

  it("loja automática com endereço fora do padrão: não reconhecido", () => {
    const info = linkInfo("https://store.steampowered.com/about");
    expect(info.canLookup).toBe(false);
    expect(info.staticNotice).toBe("Formato de link não reconhecido; ele será salvo sem leitura.");
  });

  it("Nintendo dos EUA e do Brasil têm leitura", () => {
    expect(linkInfo("https://www.nintendo.com/us/store/products/jogo-switch/").canLookup).toBe(true);
    const br = linkInfo("https://www.nintendo.com/pt-br/store/products/jogo-switch/");
    expect(br.canLookup).toBe(true);
    expect(br.staticNotice).toBeNull();
  });
});

describe("noticeForLookup", () => {
  it("carregando: nenhum aviso", () => {
    expect(noticeForLookup({ url: "x", status: "loading" })).toBeNull();
  });

  it("nome e ícone/capa lidos", () => {
    expect(noticeForLookup(done("x", dto()))).toMatchObject({ tone: "ok", text: "Dados lidos: nome e ícone." });
    const wide = dto({ suggestion: { name: "J", coverUrl: "https://c", coverStyle: "wide" } });
    expect(noticeForLookup(done("x", wide))?.text).toBe("Dados lidos: nome e capa.");
  });

  it("parcial: diz o que faltou", () => {
    const onlyName = dto({ notice: "partial", suggestion: { name: "J", coverUrl: null, coverStyle: "wide" } });
    expect(noticeForLookup(done("x", onlyName))).toMatchObject({
      tone: "warn",
      text: "Nome encontrado; a capa não veio: envie uma.",
    });
    const onlyCover = dto({ notice: "partial", suggestion: { name: null, coverUrl: "https://c", coverStyle: "wide" } });
    expect(noticeForLookup(done("x", onlyCover))?.text).toBe("Capa encontrada; o nome não veio: digite-o.");
  });

  it("indisponível usa o nome da loja", () => {
    const entry = done("x", dto({ notice: "unavailable", suggestion: null }));
    expect(noticeForLookup(entry)?.text).toBe(
      "Não foi possível ler os dados do Google Play agora. Preencha o nome e envie a capa.",
    );
    expect(unavailableText("gog")).toContain("da GOG");
  });

  it("loja manual e formato não reconhecido", () => {
    const manual = dto({ store: "epic", storeName: "Epic Games Store", notice: "manual_store", suggestion: null });
    expect(noticeForLookup(done("x", manual))).toMatchObject({ tone: "info" });
    const nintendo = dto({ store: "nintendo", storeName: "Nintendo", notice: "unrecognized", suggestion: null });
    expect(noticeForLookup(done("x", nintendo))?.text).toContain("Nintendo");
    expect(noticeForLookup(done("x", nintendo))?.text).not.toContain("não reconhecido");
    const other = dto({ store: "steam", storeName: "Steam", notice: "unrecognized", suggestion: null });
    expect(noticeForLookup(done("x", other))?.text).toContain("não reconhecido");
  });

  it("duplicado e mesmo nome vêm junto", () => {
    const duplicated = noticeForLookup(done("x", dto({ duplicate: { id: 3, name: "Outro" } })));
    expect(duplicated?.duplicate).toEqual({ id: 3, name: "Outro" });
    const same = noticeForLookup(done("x", dto({ sameName: { id: 4, name: "Jogo" } })));
    expect(same?.sameName).toEqual({ id: 4, name: "Jogo" });
    expect(same?.duplicate).toBeNull();
  });

  it("falha da action vira aviso, nunca erro", () => {
    expect(noticeForLookup({ url: "x", status: "failed", message: "Falhou" })).toMatchObject({
      tone: "warn",
      text: "Falhou",
    });
  });
});

describe("estado das buscas", () => {
  it("a busca só vale para o texto pesquisado", () => {
    const row = { key: 0, url: " https://a " };
    expect(currentLookup(row, { 0: done("https://a", dto()) })).not.toBeNull();
    expect(currentLookup(row, { 0: done("https://b", dto()) })).toBeNull();
    expect(currentLookup(row, {})).toBeNull();
  });

  it("duplicado vigente bloqueia; duplicado de texto antigo não", () => {
    const state = initLinks(["https://a"]);
    const duplicate = done("https://a", dto({ duplicate: { id: 1, name: "X" } }));
    expect(hasDuplicate(state, { 0: duplicate })).toBe(true);
    expect(hasDuplicate(setLinkUrl(state, 0, "https://b"), { 0: duplicate })).toBe(false);
    expect(hasDuplicate(state, { 0: { url: "https://a", status: "failed", message: "x" } })).toBe(false);
  });

  it("junta sugestões na ordem e ignora duplicadas ou vazias", () => {
    const state = initLinks(["https://a", "https://b", "https://c", "https://d"]);
    const lookups = {
      0: done("https://a", dto()),
      1: done("https://b", dto({ duplicate: { id: 1, name: "X" } })),
      2: done("https://c", dto({ suggestion: { name: null, coverUrl: null, coverStyle: "wide" } })),
      3: done("https://d", dto({ store: "gog", storeName: "GOG", suggestion: { name: "jogo ", coverUrl: null, coverStyle: "wide" } })),
    };
    const suggestions = collectSuggestions(state, lookups);
    expect(suggestions.map((item) => item.key)).toEqual([0, 3]);
    expect(suggestedNames(suggestions)).toEqual([{ name: "Jogo", storeName: "Google Play" }]);
  });

  it("acha o appId da Steam nas linhas", () => {
    expect(steamAppIdOf(initLinks(["https://gog.com/game/x", "https://store.steampowered.com/app/620/"]))).toBe(620);
    expect(steamAppIdOf(initLinks(["https://exemplo.com"]))).toBeNull();
  });
});
