import { describe, expect, it } from "vitest";
import {
  appStoreCountry,
  parseStoreLink,
  STORES,
  storeLinkText,
  validateStoreCover,
} from "./stores";

function ok(input: string) {
  const result = parseStoreLink(input);
  if (!result.ok) throw new Error(result.message);
  return result.link;
}

describe("parseStoreLink: detecção e identificadores", () => {
  it("Steam", () => {
    const link = ok("https://store.steampowered.com/app/620/Portal_2/");
    expect(link).toMatchObject({ store: "steam", externalId: "620", automatic: true });
  });

  it("GOG, com e sem idioma, e URL canônica", () => {
    expect(ok("https://www.gog.com/en/game/Hollow_Knight")).toMatchObject({
      store: "gog",
      externalId: "hollow_knight",
      automatic: true,
    });
    expect(ok("https://gog.com/game/hades")).toMatchObject({ externalId: "hades" });
    expect(STORES.gog.canonicalUrl?.(new URL("https://gog.com/game/hades"), "hades")).toBe(
      "https://www.gog.com/en/game/hades",
    );
  });

  it("Nintendo EUA e Brasil são automáticas; outras páginas Nintendo são manuais", () => {
    const us = ok("https://www.nintendo.com/us/store/products/hades-switch/");
    expect(us).toMatchObject({ store: "nintendo", externalId: "hades-switch", automatic: true });
    const br = ok("https://www.nintendo.com/PT-BR/store/products/Hades-Switch");
    expect(br).toMatchObject({ store: "nintendo", externalId: "hades-switch", automatic: true });
    expect(STORES.nintendo.canonicalUrl?.(new URL(br.url), "hades-switch")).toBe(
      "https://www.nintendo.com/pt-br/store/products/hades-switch/",
    );
    expect(STORES.nintendo.canonicalUrl?.(new URL(us.url), "hades-switch")).toBe(
      "https://www.nintendo.com/us/store/products/hades-switch/",
    );
    for (const manual of [
      "https://www.nintendo.com/pt-br/games/detail/hades-switch/",
      "https://www.nintendo.com/pt-br/",
      "https://www.nintendo.com/es-mx/store/products/hades-switch/",
      "https://www.nintendo.com/pt-br/Jogos/Nintendo-Switch/Hades-1234.html",
    ]) {
      const link = ok(manual);
      expect(link).toMatchObject({ store: "nintendo", externalId: null, automatic: false });
      expect(link.notice).toBe("unrecognized");
    }
    expect(ok("https://www.nintendo.co.jp/switch/index.html").store).toBe("nintendo");
    expect(ok("https://store.nintendo.co.uk/en_gb/x").store).toBe("nintendo");
  });

  it("Google Play valida o pacote e monta a URL canônica", () => {
    const link = ok("https://play.google.com/store/apps/details?id=com.supercell.clashofclans&hl=en");
    expect(link).toMatchObject({ store: "google_play", externalId: "com.supercell.clashofclans" });
    expect(
      STORES.google_play.canonicalUrl?.(new URL(link.url), link.externalId as string),
    ).toBe("https://play.google.com/store/apps/details?id=com.supercell.clashofclans&hl=pt_BR");
    const bad = ok("https://play.google.com/store/apps/details?id=semponto");
    expect(bad).toMatchObject({ store: "google_play", externalId: null, automatic: false });
  });

  it("App Store: id e país", () => {
    const url = "https://apps.apple.com/us/app/clash-of-clans/id529479190";
    expect(ok(url)).toMatchObject({ store: "app_store", externalId: "529479190", automatic: true });
    expect(appStoreCountry(url)).toBe("us");
    expect(appStoreCountry("https://apps.apple.com/app/id529479190")).toBe("br");
    expect(appStoreCountry("lixo")).toBe("br");
    expect(ok("https://itunes.apple.com/br/app/x/id1?mt=8").externalId).toBe("1");
  });

  it("lojas só manuais e outro link", () => {
    for (const [url, store] of [
      ["https://store.epicgames.com/pt-BR/p/hades", "epic"],
      ["https://supergiant.itch.io/hades", "itch"],
      ["https://itch.io/games", "itch"],
      ["https://store.playstation.com/pt-br/concept/1", "playstation"],
      ["https://www.xbox.com/pt-BR/games/store/x/1", "xbox"],
      ["https://apps.microsoft.com/detail/abc", "other"],
      ["https://exemplo.com/jogo", "other"],
    ] as const) {
      const link = ok(url);
      expect(link.store).toBe(store);
      expect(link.externalId).toBeNull();
      expect(link.automatic).toBe(false);
      expect(link.notice).toBeUndefined();
    }
  });

  it("http vira https nas lojas conhecidas e o fragmento sai", () => {
    expect(ok("http://store.steampowered.com/app/620/#reviews").url).toBe(
      "https://store.steampowered.com/app/620/",
    );
    expect(ok("http://store.epicgames.com/p/x").url).toBe("https://store.epicgames.com/p/x");
  });

  it("formato desconhecido de loja conhecida vira manual com aviso", () => {
    const link = ok("https://store.steampowered.com/bundle/123/");
    expect(link).toMatchObject({ store: "steam", externalId: null, automatic: false });
    expect(link.notice).toBe("unrecognized");
    expect(ok("https://www.gog.com/en/games").notice).toBe("unrecognized");
  });

  it("recusa o que é inseguro ou não é link", () => {
    expect(parseStoreLink("hades").ok).toBe(false);
    expect(parseStoreLink("   ").ok).toBe(false);
    expect(parseStoreLink("ftp://store.steampowered.com/app/1").ok).toBe(false);
    expect(parseStoreLink("https://user:senha@store.steampowered.com/app/1").ok).toBe(false);
    expect(parseStoreLink(`https://exemplo.com/${"a".repeat(500)}`).ok).toBe(false);
    expect(parseStoreLink("http://exemplo.com/jogo").ok).toBe(false);
    expect(parseStoreLink("https://exemplo.com/jogo").ok).toBe(true);
  });
});

describe("validateStoreCover", () => {
  it("aceita hosts de imagem das lojas", () => {
    expect(validateStoreCover("https://images.gog-statics.com/a.jpg")).toEqual({ store: "gog" });
    expect(validateStoreCover("https://play-lh.googleusercontent.com/abc")).toEqual({
      store: "google_play",
    });
    expect(validateStoreCover("https://assets.nintendo.com/image/x.jpg")).toEqual({
      store: "nintendo",
    });
    expect(validateStoreCover("https://is3-ssl.mzstatic.com/image/a.jpg")).toEqual({
      store: "app_store",
    });
    expect(
      validateStoreCover("https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg"),
    ).toEqual({ store: "steam" });
  });

  it("recusa host fora da lista, porta, credenciais, http e excesso", () => {
    expect(validateStoreCover("https://evil.example/a.jpg")).toBeNull();
    expect(validateStoreCover("https://images.gog-statics.com.evil.example/a.jpg")).toBeNull();
    expect(validateStoreCover("https://images.gog-statics.com:8443/a.jpg")).toBeNull();
    expect(validateStoreCover("https://u:p@images.gog-statics.com/a.jpg")).toBeNull();
    expect(validateStoreCover("http://images.gog-statics.com/a.jpg")).toBeNull();
    expect(validateStoreCover(`https://images.gog-statics.com/${"a".repeat(500)}`)).toBeNull();
    expect(validateStoreCover("https://is-ssl.mzstatic.com/a.jpg")).toBeNull();
    expect(validateStoreCover(42)).toBeNull();
    expect(validateStoreCover("lixo")).toBeNull();
  });

  it("Steam exige o caminho de um app", () => {
    expect(validateStoreCover("https://cdn.steamstatic.com/outra/coisa.jpg")).toBeNull();
    expect(
      validateStoreCover("https://shared.steamstatic.com/store_item_assets/steam/apps/620/x.jpg"),
    ).toEqual({ store: "steam" });
  });
});

describe("cleanTitle", () => {
  it("GOG", () => {
    const clean = STORES.gog.cleanTitle!;
    expect(clean("Hollow Knight 50% off | GOG.COM")).toBe("Hollow Knight");
    expect(clean("Hades | GOG.COM")).toBe("Hades");
    expect(clean("  |  ")).toBeNull();
  });

  it("Google Play", () => {
    const clean = STORES.google_play.cleanTitle!;
    expect(clean("Clash of Clans – Apps no Google Play")).toBe("Clash of Clans");
    expect(clean("Spider-Man - Apps on Google Play")).toBe("Spider-Man");
  });

  it("Nintendo", () => {
    const clean = STORES.nintendo.cleanTitle!;
    expect(
      clean("The Legend of Zelda™: Tears of the Kingdom for Nintendo Switch - Nintendo Official Site"),
    ).toBe("The Legend of Zelda™: Tears of the Kingdom");
    expect(clean("Mario Kart World for Nintendo Switch 2 - Nintendo Official Site")).toBe(
      "Mario Kart World",
    );
    expect(
      clean("Mario Kart™ 8 Deluxe para Nintendo Switch - Site Oficial da Nintendo para Brasil"),
    ).toBe("Mario Kart™ 8 Deluxe");
    expect(
      clean(
        "The Legend of Zelda: Ocarina of Time – Nintendo Switch 2 Exclusive - Site Oficial da Nintendo para Brasil",
      ),
    ).toBe("The Legend of Zelda: Ocarina of Time – Nintendo Switch 2 Exclusive");
  });

  it("junta espaços e corta em 120 caracteres", () => {
    expect(STORES.gog.cleanTitle!("A   B\r\n C")).toBe("A B C");
    expect(STORES.gog.cleanTitle!("x".repeat(300))).toHaveLength(120);
  });
});

describe("storeLinkText", () => {
  it("monta título e rótulo de acessibilidade", () => {
    expect(storeLinkText("gog", "Hades")).toEqual({
      title: "Ver na GOG",
      ariaLabel: "Ver Hades na GOG (abre em outra aba)",
    });
    expect(storeLinkText("google_play", "X").title).toBe("Ver no Google Play");
    expect(storeLinkText("other", "Hades")).toEqual({
      title: "Abrir página do jogo",
      ariaLabel: "Abrir página de Hades (abre em outra aba)",
    });
  });
});
