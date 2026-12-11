import { describe, expect, it } from "vitest";
import { aboutInitials, displayHost, linkIconKind } from "@/lib/about-ui";

describe("linkIconKind", () => {
  it("reconhece as redes pelo domínio", () => {
    expect(linkIconKind("https://www.youtube.com/@canal")).toBe("youtube");
    expect(linkIconKind("https://youtu.be/abc")).toBe("youtube");
    expect(linkIconKind("https://m.twitch.tv/canal")).toBe("twitch");
    expect(linkIconKind("https://instagram.com/canal")).toBe("instagram");
  });

  it("não confunde domínios parecidos", () => {
    expect(linkIconKind("https://notyoutube.com/")).toBe("site");
    expect(linkIconKind("https://youtube.com.exemplo.com/x")).toBe("link");
  });

  it("página inicial de outro domínio é site; o resto é link genérico", () => {
    expect(linkIconKind("https://canal.com.br")).toBe("site");
    expect(linkIconKind("https://canal.com.br/")).toBe("site");
    expect(linkIconKind("https://canal.com.br/post/1")).toBe("link");
    expect(linkIconKind("https://canal.com.br/?a=1")).toBe("link");
  });

  it("endereço inválido é link genérico", () => {
    expect(linkIconKind("não é url")).toBe("link");
  });
});

describe("displayHost", () => {
  it("tira o www.", () => {
    expect(displayHost("https://www.twitch.tv/canal")).toBe("twitch.tv");
    expect(displayHost("nada")).toBe("");
  });
});

describe("aboutInitials", () => {
  it("usa a primeira e a última palavra", () => {
    expect(aboutInitials("Canal do Fulano")).toBe("CF");
    expect(aboutInitials("  maria  silva ")).toBe("MS");
  });

  it("uma palavra dá uma letra; acentos e símbolos são tratados", () => {
    expect(aboutInitials("Fulano")).toBe("F");
    expect(aboutInitials("@ élio - TV")).toBe("ÉT");
  });

  it("sem letras devolve ?", () => {
    expect(aboutInitials("   ")).toBe("?");
    expect(aboutInitials("--")).toBe("?");
  });
});
