// Lógica pura da lista de links das lojas no cadastro de jogos (sem React, testável).
// A leitura automática é só uma sugestão: nada aqui bloqueia o preenchimento manual.
import { type CoverStyle, parseStoreLink, STORES, type StoreId } from "@/lib/stores";
import type { GameLinkLookupDTO } from "@/lib/types";

export const MAX_LINKS = 8;

export type LinkRow = { key: number; url: string };
export type LinksState = {
  rows: LinkRow[];
  /** `key` da linha do link principal. */
  primaryKey: number;
  nextKey: number;
};

/** Começa com os links salvos (o principal primeiro) ou com uma linha vazia. */
export function initLinks(urls: string[]): LinksState {
  const list = urls.length > 0 ? urls.slice(0, MAX_LINKS) : [""];
  return {
    rows: list.map((url, key) => ({ key, url })),
    primaryKey: 0,
    nextKey: list.length,
  };
}

export const canAddLink = (state: LinksState) => state.rows.length < MAX_LINKS;

export function addLink(state: LinksState): LinksState {
  if (!canAddLink(state)) return state;
  return {
    ...state,
    rows: [...state.rows, { key: state.nextKey, url: "" }],
    nextKey: state.nextKey + 1,
  };
}

/** Remove a linha; se era a principal, a primeira restante assume. Nunca fica sem linhas. */
export function removeLink(state: LinksState, key: number): LinksState {
  if (!state.rows.some((row) => row.key === key)) return state;
  const rows = state.rows.filter((row) => row.key !== key);
  if (rows.length === 0) {
    return { rows: [{ key: state.nextKey, url: "" }], primaryKey: state.nextKey, nextKey: state.nextKey + 1 };
  }
  const primaryKey = state.primaryKey === key ? rows[0].key : state.primaryKey;
  return { ...state, rows, primaryKey };
}

export function setLinkUrl(state: LinksState, key: number, url: string): LinksState {
  return { ...state, rows: state.rows.map((row) => (row.key === key ? { ...row, url } : row)) };
}

export function setPrimaryLink(state: LinksState, key: number): LinksState {
  return state.rows.some((row) => row.key === key) ? { ...state, primaryKey: key } : state;
}

/** Posição (no formulário, contando linhas vazias) do link principal: vai em `primaryLink`. */
export function primaryIndex(state: LinksState): number {
  const index = state.rows.findIndex((row) => row.key === state.primaryKey);
  return index === -1 ? 0 : index;
}

/** Chave do erro de uma linha em `fieldErrors` (a mesma usada pelo servidor). */
export const linkErrorKey = (index: number) => `link-${index}`;

/** Quantas linhas têm algum texto. */
export const filledLinks = (state: LinksState) => state.rows.filter((row) => row.url.trim() !== "").length;

// ---------------------------------------------------------------------------
// Leitura ao vivo (cliente) do que se sabe só pelo texto do link

export type LinkBadge = { label: string; known: boolean };

/** "da Steam", "do Google Play": complemento de frase a partir do `phrase` da loja. */
export function deStore(store: StoreId): string {
  const { phrase } = STORES[store];
  return `d${phrase.slice(1)}`;
}

function manualStoreText(store: StoreId): string {
  if (store === "other") {
    return "Este link não tem leitura automática. Ele será salvo do mesmo jeito.";
  }
  const article = STORES[store].phrase.startsWith("no ") ? "O" : "A";
  return `${article} ${STORES[store].name} não tem leitura automática. O link será salvo do mesmo jeito.`;
}

export type LinkInfo = {
  badge: LinkBadge;
  /** Loja detectada; `null` com o campo vazio ou sem link válido. */
  store: StoreId | null;
  /** Há leitura automática para este link (habilita "Buscar dados"). */
  canLookup: boolean;
  /** Aviso que não depende do servidor (loja manual, formato fora do padrão). */
  staticNotice: string | null;
};

/** Loja detectada ao vivo no cliente. Link vazio ou inválido: selo "Loja" tracejado. */
export function linkInfo(url: string): LinkInfo {
  const text = url.trim();
  const parsed = text ? parseStoreLink(text) : null;
  if (!parsed || !parsed.ok) {
    return { badge: { label: "Loja", known: false }, store: null, canLookup: false, staticNotice: null };
  }
  const { link } = parsed;
  const def = STORES[link.store];
  let staticNotice: string | null = null;
  if (def.read === "manual") staticNotice = manualStoreText(link.store);
  else if (link.notice === "unrecognized") staticNotice = unrecognizedText(link.store);
  return {
    badge: { label: def.name, known: true },
    store: link.store,
    canLookup: link.automatic,
    staticNotice,
  };
}

/** Nintendo fora das páginas /store/products/ (EUA e Brasil) não tem leitura: é "manual". */
function unrecognizedText(store: StoreId): string {
  if (store === "nintendo") {
    return "A Nintendo só tem leitura automática nas lojas dos EUA e do Brasil (páginas /store/products/). O link será salvo do mesmo jeito.";
  }
  return "Formato de link não reconhecido; ele será salvo sem leitura.";
}

// ---------------------------------------------------------------------------
// Resultado da busca de uma linha

export type LookupEntry =
  | { url: string; status: "loading" }
  | { url: string; status: "done"; dto: GameLinkLookupDTO }
  /** A action lançou ou recusou o link: vira só um aviso. */
  | { url: string; status: "failed"; message: string };

export type LookupMap = Record<number, LookupEntry | undefined>;

/** A busca só vale para o texto exato pesquisado: mudou o link, a sugestão some. */
export function currentLookup(row: LinkRow, lookups: LookupMap): LookupEntry | null {
  const entry = lookups[row.key];
  return entry && entry.url === row.url.trim() ? entry : null;
}

export type LinkNotice = {
  tone: "ok" | "info" | "warn";
  text: string;
  /** Mesmo link em outro jogo: único bloqueio. */
  duplicate: { id: number; name: string } | null;
  /** Jogo com o mesmo nome: só um aviso. */
  sameName: { id: number; name: string } | null;
};

export const unavailableText = (store: StoreId) =>
  `Não foi possível ler os dados ${deStore(store)} agora. Preencha o nome e envie a capa.`;

function readText(dto: GameLinkLookupDTO): string {
  const name = dto.suggestion?.name;
  const cover = dto.suggestion?.coverUrl;
  if (name && cover) {
    return `Dados lidos: nome e ${dto.suggestion?.coverStyle === "icon" ? "ícone" : "capa"}.`;
  }
  if (name) return "Nome encontrado; a capa não veio: envie uma.";
  if (cover) return "Capa encontrada; o nome não veio: digite-o.";
  return unavailableText(dto.store);
}

/** O aviso de uma busca concluída. Falhas nunca bloqueiam; só `duplicate` bloqueia. */
export function noticeForLookup(entry: LookupEntry): LinkNotice | null {
  if (entry.status === "loading") return null;
  if (entry.status === "failed") {
    return { tone: "warn", text: entry.message, duplicate: null, sameName: null };
  }
  const { dto } = entry;
  const base = { duplicate: dto.duplicate, sameName: dto.sameName };
  if (dto.duplicate) return { tone: "warn", text: "", ...base };
  switch (dto.notice) {
    case "unavailable":
      return { tone: "warn", text: unavailableText(dto.store), ...base };
    case "manual_store":
      return { tone: "info", text: manualStoreText(dto.store), ...base };
    case "unrecognized":
      return { tone: "info", text: unrecognizedText(dto.store), ...base };
    case "partial":
      return { tone: "warn", text: readText(dto), ...base };
    default:
      return dto.suggestion
        ? { tone: dto.suggestion.name && dto.suggestion.coverUrl ? "ok" : "warn", text: readText(dto), ...base }
        : { tone: "warn", text: unavailableText(dto.store), ...base };
  }
}

/** Resultado de uma action que lançou (rede, servidor): vira o aviso "indisponível". */
export function failedEntry(url: string, store: StoreId | null, message?: string): LookupEntry {
  return {
    url,
    status: "failed",
    message: message ?? (store ? unavailableText(store) : "Não foi possível ler este link agora. Preencha o nome e envie a capa."),
  };
}

/** Algum link atual é duplicado de outro jogo: o salvamento deve ser barrado. */
export function hasDuplicate(state: LinksState, lookups: LookupMap): boolean {
  return state.rows.some((row) => {
    const entry = currentLookup(row, lookups);
    return entry?.status === "done" && entry.dto.duplicate !== null;
  });
}

// ---------------------------------------------------------------------------
// Sugestões que alimentam nome e capa

export type LinkSuggestion = {
  key: number;
  store: StoreId;
  storeName: string;
  name: string | null;
  coverUrl: string | null;
  coverStyle: CoverStyle;
};

/** Sugestões das linhas cuja busca ainda vale, na ordem do formulário. */
export function collectSuggestions(state: LinksState, lookups: LookupMap): LinkSuggestion[] {
  const result: LinkSuggestion[] = [];
  for (const row of state.rows) {
    const entry = currentLookup(row, lookups);
    if (entry?.status !== "done" || entry.dto.duplicate || !entry.dto.suggestion) continue;
    const { name, coverUrl, coverStyle } = entry.dto.suggestion;
    if (!name && !coverUrl) continue;
    result.push({
      key: row.key,
      store: entry.dto.store,
      storeName: entry.dto.storeName,
      name,
      coverUrl,
      coverStyle,
    });
  }
  return result;
}

/** appId da primeira linha Steam reconhecida (a capa padrão da Steam não precisa de leitura). */
export function steamAppIdOf(state: LinksState): number | null {
  for (const row of state.rows) {
    const parsed = row.url.trim() ? parseStoreLink(row.url) : null;
    if (parsed?.ok && parsed.link.store === "steam" && parsed.link.externalId) {
      return Number(parsed.link.externalId);
    }
  }
  return null;
}

/** Nomes sugeridos distintos (ignorando caixa e espaços), na ordem das linhas. */
export function suggestedNames(suggestions: LinkSuggestion[]): { name: string; storeName: string }[] {
  const seen = new Set<string>();
  const result: { name: string; storeName: string }[] = [];
  for (const item of suggestions) {
    if (!item.name) continue;
    const key = item.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ name: item.name, storeName: item.storeName });
  }
  return result;
}
