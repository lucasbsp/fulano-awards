import { describe, expect, it } from "vitest";
import { parseSteamAppId, steamCapsuleUrl, steamHeaderUrl } from "./steam";

describe("parseSteamAppId", () => {
  it.each([
    ["https://store.steampowered.com/app/620/", 620],
    ["https://store.steampowered.com/app/620", 620],
    ["https://store.steampowered.com/app/620/Portal_2/?l=brazilian#x", 620],
    ["  http://store.steampowered.com/app/620/  ", 620],
    ["https://store.steampowered.com/agecheck/app/620/", 620],
  ])("aceita %s", (url, appId) => {
    expect(parseSteamAppId(url)).toBe(appId);
  });

  it.each([
    "",
    "620",
    "store.steampowered.com/app/620",
    "https://store.steampowered.com/",
    "https://store.steampowered.com/app/abc",
    "https://store.steampowered.com/app/620abc",
    "https://store.steampowered.com/app/0",
    "https://store.steampowered.com/app/9999999999",
    "https://store.steampowered.com/bundle/232",
    "https://steamcommunity.com/app/620",
    "https://store.steampowered.com.evil.test/app/620",
    "https://evil.test/?u=https://store.steampowered.com/app/620",
    "javascript:alert(1)",
  ])("recusa %j", (url) => {
    expect(parseSteamAppId(url)).toBeNull();
  });
});

describe("URLs de capa", () => {
  it("monta header e capsule a partir do appId", () => {
    expect(steamHeaderUrl(620)).toBe(
      "https://cdn.cloudflare.steamstatic.com/steam/apps/620/header.jpg",
    );
    expect(steamCapsuleUrl(620)).toBe(
      "https://cdn.cloudflare.steamstatic.com/steam/apps/620/capsule_616x353.jpg",
    );
  });
});
