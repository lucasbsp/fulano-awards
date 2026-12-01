// Funções puras (sem dependências de servidor ou cliente).

const STEAM_CDN = "https://cdn.cloudflare.steamstatic.com/steam/apps";
const MAX_APP_ID = 2_147_483_647; // limite do integer do Postgres

/** Extrai o appId de um link de jogo da loja Steam; `null` se não for um. */
export function parseSteamAppId(input: string): number | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.hostname !== "store.steampowered.com") return null;

  const match = /^\/(?:agecheck\/)?app\/(\d+)(?:\/|$)/.exec(url.pathname);
  if (!match) return null;

  const appId = Number(match[1]);
  return appId > 0 && appId <= MAX_APP_ID ? appId : null;
}

/** Capa 460x215. */
export function steamHeaderUrl(appId: number): string {
  return `${STEAM_CDN}/${appId}/header.jpg`;
}

/** Capa 616x353. */
export function steamCapsuleUrl(appId: number): string {
  return `${STEAM_CDN}/${appId}/capsule_616x353.jpg`;
}
