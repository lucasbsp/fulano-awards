// Registro das lojas de jogos. Funções puras (importáveis no cliente e no servidor).
// A leitura automática é só uma sugestão: qualquer link de loja conhecida é aceito,
// mesmo que o formato do endereço mude (vira link manual).
import { parseSteamAppId } from "@/lib/steam";

export const STORE_IDS = [
  "steam",
  "gog",
  "nintendo",
  "google_play",
  "app_store",
  "epic",
  "itch",
  "playstation",
  "xbox",
  "other",
] as const;

export type StoreId = (typeof STORE_IDS)[number];
export type StoreRead = "api" | "og" | "manual";
export type CoverStyle = "wide" | "icon";

export type StoreDef = {
  id: StoreId;
  name: string;
  /** Complemento de frase: "Ver {phrase}". */
  phrase: string;
  read: StoreRead;
  matchHost: (host: string) => boolean;
  /** Identificador do jogo na loja, ou `null` se o endereço não segue o padrão. */
  parseId?: (url: URL) => string | null;
  canonicalUrl?: (url: URL, id: string) => string;
  /** Únicos hosts que o servidor pode consultar (inclusive após redirecionamentos). */
  pageHosts?: string[];
  isImageHost?: (host: string) => boolean;
  cleanTitle?: (raw: string) => string | null;
  defaultCoverStyle: CoverStyle;
};

export const MAX_LINK_LENGTH = 500;
const MAX_TITLE_LENGTH = 120;

const isHostOrSub = (host: string, base: string) =>
  host === base || host.endsWith(`.${base}`);

/** Junta espaços, corta em 120 caracteres e devolve `null` se vazio. */
function tidy(value: string): string | null {
  const text = value.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH).trim();
  return text || null;
}

const GOG_PATH = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?game\/([a-z0-9_]+)\/?$/i;
const NINTENDO_PATH = /^\/(us|pt-br)\/store\/products\/([a-z0-9-]+)\/?$/i;
const PACKAGE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/;
const APPLE_ID_PATH = /\/id(\d+)(?:[/?]|$)/;
const APPLE_IMAGE_HOST = /^is\d+-ssl\.mzstatic\.com$/;
const NINTENDO_HOST = /(^|\.)nintendo\.(com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2,3})$/;

export const STORES: Record<StoreId, StoreDef> = {
  steam: {
    id: "steam",
    name: "Steam",
    phrase: "na Steam",
    read: "api",
    matchHost: (host) => host === "store.steampowered.com",
    parseId: (url) => {
      const appId = parseSteamAppId(url.href);
      return appId === null ? null : String(appId);
    },
    canonicalUrl: (_url, id) => `https://store.steampowered.com/app/${id}/`,
    isImageHost: (host) => host.endsWith(".steamstatic.com"),
    defaultCoverStyle: "wide",
  },
  gog: {
    id: "gog",
    name: "GOG",
    phrase: "na GOG",
    read: "og",
    matchHost: (host) => host === "gog.com" || host === "www.gog.com",
    parseId: (url) => GOG_PATH.exec(url.pathname)?.[1].toLowerCase() ?? null,
    canonicalUrl: (_url, id) => `https://www.gog.com/en/game/${id}`,
    pageHosts: ["www.gog.com", "gog.com"],
    isImageHost: (host) => host.endsWith(".gog-statics.com"),
    cleanTitle: (raw) => {
      const cut = raw.split(" | ")[0].replace(/\s*-?\d{1,3}% off\b.*$/i, "");
      return tidy(cut);
    },
    defaultCoverStyle: "wide",
  },
  nintendo: {
    id: "nintendo",
    name: "Nintendo",
    phrase: "na Nintendo",
    read: "og",
    matchHost: (host) => NINTENDO_HOST.test(host),
    parseId: (url) =>
      url.hostname === "www.nintendo.com"
        ? (NINTENDO_PATH.exec(url.pathname)?.[2].toLowerCase() ?? null)
        : null,
    canonicalUrl: (url, id) => {
      const locale = NINTENDO_PATH.exec(url.pathname)?.[1].toLowerCase() ?? "us";
      return `https://www.nintendo.com/${locale}/store/products/${id}/`;
    },
    pageHosts: ["www.nintendo.com"],
    isImageHost: (host) => host === "assets.nintendo.com",
    cleanTitle: (raw) =>
      tidy(
        raw
          .replace(/\s+-\s+Nintendo Official Site$/i, "")
          .replace(/\s+-\s+Site Oficial da Nintendo para Brasil$/i, "")
          .replace(/\s+for Nintendo Switch(\s*2)?$/i, "")
          .replace(/\s+para Nintendo Switch(\s*2)?$/i, ""),
      ),
    defaultCoverStyle: "wide",
  },
  google_play: {
    id: "google_play",
    name: "Google Play",
    phrase: "no Google Play",
    read: "og",
    matchHost: (host) => host === "play.google.com",
    parseId: (url) => {
      if (url.pathname !== "/store/apps/details") return null;
      const id = url.searchParams.get("id");
      return id && PACKAGE.test(id) ? id : null;
    },
    canonicalUrl: (_url, id) =>
      `https://play.google.com/store/apps/details?id=${encodeURIComponent(id)}&hl=pt_BR`,
    pageHosts: ["play.google.com"],
    isImageHost: (host) => host === "play-lh.googleusercontent.com",
    cleanTitle: (raw) => tidy(raw.replace(/\s+[–—-]\s+[^–—-]*Google Play\s*$/i, "")),
    defaultCoverStyle: "icon",
  },
  app_store: {
    id: "app_store",
    name: "App Store",
    phrase: "na App Store",
    read: "api",
    matchHost: (host) => host === "apps.apple.com" || host === "itunes.apple.com",
    parseId: (url) => APPLE_ID_PATH.exec(url.pathname)?.[1] ?? null,
    isImageHost: (host) => APPLE_IMAGE_HOST.test(host),
    defaultCoverStyle: "icon",
  },
  epic: {
    id: "epic",
    name: "Epic Games Store",
    phrase: "na Epic Games Store",
    read: "manual",
    matchHost: (host) => host === "store.epicgames.com" || host === "www.epicgames.com",
    defaultCoverStyle: "wide",
  },
  itch: {
    id: "itch",
    name: "itch.io",
    phrase: "no itch.io",
    read: "manual",
    matchHost: (host) => isHostOrSub(host, "itch.io"),
    defaultCoverStyle: "wide",
  },
  playstation: {
    id: "playstation",
    name: "PlayStation Store",
    phrase: "na PlayStation Store",
    read: "manual",
    matchHost: (host) => host === "store.playstation.com" || host === "www.playstation.com",
    defaultCoverStyle: "wide",
  },
  xbox: {
    id: "xbox",
    name: "Xbox",
    phrase: "na Xbox",
    read: "manual",
    matchHost: (host) => host === "xbox.com" || host === "www.xbox.com",
    defaultCoverStyle: "wide",
  },
  other: {
    id: "other",
    name: "Outro link",
    phrase: "no link",
    read: "manual",
    matchHost: () => true,
    defaultCoverStyle: "wide",
  },
};

/** Lojas na ordem de detecção; "other" fica por último (aceita qualquer host). */
const DETECTION_ORDER: StoreId[] = [
  "steam",
  "gog",
  "nintendo",
  "google_play",
  "app_store",
  "epic",
  "itch",
  "playstation",
  "xbox",
  "other",
];

export type StoreLink = {
  store: StoreId;
  url: string;
  externalId: string | null;
  /** `true` quando o identificador permite leitura automática. */
  automatic: boolean;
  notice?: "unrecognized";
};

export type ParseStoreLinkResult = { ok: true; link: StoreLink } | { ok: false; message: string };

/** Descobre a loja e o identificador de um link. Só recusa o que é inseguro ou não é URL. */
export function parseStoreLink(input: string): ParseStoreLinkResult {
  const text = input.trim();
  if (!text) return { ok: false, message: "Informe o link da loja." };
  if (text.length > MAX_LINK_LENGTH) {
    return { ok: false, message: `O link passa de ${MAX_LINK_LENGTH} caracteres.` };
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, message: "Isso não parece um link. Cole o endereço completo, com https://." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, message: "O link precisa começar com https://." };
  }
  if (url.username || url.password) {
    return { ok: false, message: "O link não pode conter usuário ou senha." };
  }

  const host = url.hostname.toLowerCase();
  const id = DETECTION_ORDER.find((candidate) => STORES[candidate].matchHost(host)) ?? "other";
  if (id === "other" && url.protocol !== "https:") {
    return { ok: false, message: "Para outros sites, use um link https://." };
  }
  url.protocol = "https:";
  url.hash = "";
  if (url.port === "443") url.port = "";

  const store = STORES[id];
  const externalId = store.parseId?.(url) ?? null;
  const automatic = externalId !== null && store.read !== "manual";
  const link: StoreLink = { store: id, url: url.href, externalId, automatic };
  // Loja com leitura automática, mas endereço fora do padrão: aceita como link manual.
  if (store.read !== "manual" && externalId === null) link.notice = "unrecognized";
  return { ok: true, link };
}

/** País (2 letras) do caminho de um link da App Store; "br" se não houver. */
export function appStoreCountry(url: string): string {
  try {
    const match = /^\/([a-z]{2})(?:\/|$)/i.exec(new URL(url).pathname);
    return match ? match[1].toLowerCase() : "br";
  } catch {
    return "br";
  }
}

/** Confere se a capa vem de um host de imagem de loja conhecido. */
export function validateStoreCover(value: unknown): { store: StoreId } | null {
  if (typeof value !== "string" || value.length > MAX_LINK_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  for (const id of STORE_IDS) {
    if (!STORES[id].isImageHost?.(host)) continue;
    if (id === "steam" && !/^(\/store_item_assets)?\/steam\/apps\/\d+\//.test(url.pathname)) {
      return null;
    }
    return { store: id };
  }
  return null;
}

/** Textos do botão de link externo do cartão. */
export function storeLinkText(store: StoreId, gameName: string): { title: string; ariaLabel: string } {
  if (store === "other") {
    return {
      title: "Abrir página do jogo",
      ariaLabel: `Abrir página de ${gameName} (abre em outra aba)`,
    };
  }
  const { phrase } = STORES[store];
  return {
    title: `Ver ${phrase}`,
    ariaLabel: `Ver ${gameName} ${phrase} (abre em outra aba)`,
  };
}
