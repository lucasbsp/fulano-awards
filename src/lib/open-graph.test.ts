import { describe, expect, it } from "vitest";
import { GOG_PAGE, NINTENDO_PAGE, PAGE_WITHOUT_OG, PLAY_PAGE } from "@/test/fixtures/store-pages";
import { parseOpenGraph } from "./open-graph";

describe("parseOpenGraph", () => {
  it("lê título e imagem, com property ou name e aspas simples ou duplas", () => {
    expect(parseOpenGraph(GOG_PAGE)).toEqual({
      title: "Hollow Knight 50% off | GOG.COM",
      image: "https://images.gog-statics.com/abc123_product_card_v2_mobile_slider_639.jpg",
    });
    expect(parseOpenGraph(PLAY_PAGE).title).toBe("Clash of Clans – Apps no Google Play");
    expect(parseOpenGraph(NINTENDO_PAGE).image).toBe(
      "https://assets.nintendo.com/image/upload/zelda-totk.jpg",
    );
  });

  it("devolve vazio sem og e ignora o corpo", () => {
    expect(parseOpenGraph(PAGE_WITHOUT_OG)).toEqual({});
    expect(
      parseOpenGraph('<head></head><body><meta property="og:title" content="X"></body>'),
    ).toEqual({});
  });

  it("decodifica entidades", () => {
    const html = '<meta property="og:title" content="A &amp; B &quot;c&quot; &#39;d&#39; &lt;e&gt; &#x41;&#66;">';
    expect(parseOpenGraph(html).title).toBe(`A & B "c" 'd' <e> AB`);
    expect(parseOpenGraph('<meta property="og:title" content="&#99999999999;">').title).toBe(
      "&#99999999999;",
    );
  });

  it("tolera CRLF e HTML mal formado", () => {
    const html = '<head>\r\n<meta\r\n property="og:title"\r\n content="Jogo"\r\n/>\r\n<meta property=og:image content=https://a.b/c.jpg>\r\n<meta <<< "';
    expect(parseOpenGraph(html)).toEqual({ title: "Jogo", image: "https://a.b/c.jpg" });
  });

  it("nunca lança", () => {
    expect(parseOpenGraph("")).toEqual({});
    expect(parseOpenGraph(undefined as unknown as string)).toEqual({});
  });
});
