import { describe, expect, it } from "vitest";
import { isAboutActive, safeHttpsUrl } from "./about";

describe("isAboutActive", () => {
  it("exige a área ligada e um nome preenchido", () => {
    expect(isAboutActive({ enabled: true, displayName: "Fulano" })).toBe(true);
    expect(isAboutActive({ enabled: false, displayName: "Fulano" })).toBe(false);
    expect(isAboutActive({ enabled: true, displayName: "" })).toBe(false);
    expect(isAboutActive({ enabled: true, displayName: "   " })).toBe(false);
    expect(isAboutActive({ enabled: true, displayName: null })).toBe(false);
    expect(isAboutActive(null)).toBe(false);
    expect(isAboutActive(undefined)).toBe(false);
  });
});

describe("safeHttpsUrl", () => {
  it("aceita só https completo", () => {
    expect(safeHttpsUrl("https://exemplo.com/a")).toBe("https://exemplo.com/a");
    for (const bad of [
      "http://exemplo.com",
      "javascript:alert(1)",
      "data:text/html,x",
      "mailto:a@b.com",
      "//exemplo.com",
      "https://exemplo .com",
      "https://user:senha@exemplo.com",
      "",
      null,
    ]) {
      expect(safeHttpsUrl(bad)).toBeNull();
    }
  });
});
