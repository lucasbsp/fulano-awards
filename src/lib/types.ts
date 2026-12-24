import type { StoreId } from "@/lib/stores";

export type VotingStatus = "draft" | "open" | "closed";

export type NomineeDTO = {
  id: number;
  name: string;
  imageUrl: string;
  /** "wide" (capa larga) ou "icon" (ícone quadrado de app). */
  coverStyle: "wide" | "icon";
  /** Link principal do jogo (o do botão do cartão); `null` = nenhum. */
  link: { url: string; store: StoreId } | null;
  description: string | null;
};

export type CategoryDTO = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  /** Visual próprio; `null` = padrão. */
  color: string | null;
  /** Miniatura da seção e do carrossel. */
  imageUrl: string | null;
  /** Fundo da faixa externa da seção. */
  bannerUrl: string | null;
  /** Com banner: repetir a imagem até o fim da seção. */
  bannerRepeat: boolean;
  nominees: NomineeDTO[];
};

export type EditionDTO = {
  id: number;
  name: string;
  year: number;
  /** Status efetivo (já considera o agendamento; ver src/lib/schedule.ts). */
  votingStatus: VotingStatus;
  /** Agendamento em ISO UTC; `null` = sem agendamento. */
  opensAt: string | null;
  closesAt: string | null;
  /** Resultados ocultos ao encerrar (até `resultsAt` ou até o admin publicar). */
  hideResults: boolean;
  /** Publicação agendada dos resultados (ISO UTC); só com `hideResults`. */
  resultsAt: string | null;
  /** Resultados públicos agora (regra e relógio do banco; ver resultsArePublic). */
  resultsPublic: boolean;
  countdownMode: "none" | "banner" | "box";
  /** Hora do banco (ISO UTC): a contagem não depende do relógio do visitante. */
  serverNow: string;
  /** Visual próprio; `null` = padrão. */
  accentColor: string | null;
  /** Fundo do banner, só sem imagem; `null` = cor padrão fixa. */
  bannerColor: string | null;
  bannerUrl: string | null;
};

export type SiteSettingsDTO = {
  /** Já resolvido: o configurado ou o padrão. */
  siteName: string;
  primaryColor: string | null;
  logoUrl: string | null;
  /** Ícone do site enviado; `null` = favicon padrão. */
  faviconUrl: string | null;
};

export type AboutLinkDTO = { label: string; url: string };

export type AboutWorkDTO = {
  title: string;
  description: string;
  imageUrl: string | null;
  url: string;
  /** Já resolvido: o configurado ou "Ver". */
  buttonLabel: string;
};

/** Área "Sobre". Ver o contrato em src/lib/about.ts. */
export type AboutSettingsDTO = {
  enabled: boolean;
  /** Na home: cartão completo abaixo do banner ou faixa fina. */
  placement: "card" | "strip";
  /** Vazio quando não configurado. */
  displayName: string;
  tagline: string;
  avatarUrl: string | null;
  avatarShape: "round" | "square";
  /** Texto simples (parseSimpleText); nunca HTML. */
  bio: string | null;
  /** Presente só com rótulo e endereço https. */
  primaryButton: AboutLinkDTO | null;
  /** "Onde encontrar": até 8. */
  links: AboutLinkDTO[];
  /** "Trabalhos em destaque": até 6. */
  works: AboutWorkDTO[];
};

export type CatalogDTO = {
  edition: EditionDTO;
  categories: CategoryDTO[];
} | null;

export type ViewerDTO =
  | { signedIn: false }
  | {
      signedIn: true;
      name: string | null;
      image: string | null;
      isAdmin: boolean;
      votes: Record<number, number>;
    };

export type ResultRowDTO = {
  gameId: number;
  name: string;
  imageUrl: string;
  coverStyle: "wide" | "icon";
  votes: number;
  percent: number;
  isWinner: boolean;
};

export type CategoryResultDTO = {
  categoryId: number;
  name: string;
  totalVotes: number;
  rows: ResultRowDTO[];
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: "unauthenticated" | "forbidden" | "voting_closed" | "invalid" | "conflict" | "deadline_choice_required";
      message: string;
    };

/**
 * Conflito do agendamento da publicação dos resultados: nada foi gravado e o
 * admin precisa escolher uma resolução. Datas já formatadas (Brasília) para a tela.
 */
export type ScheduleConflict = {
  kind: "closing-missing" | "results-before-closing";
  /** Encerramento digitado (formatado); `null` quando não há. */
  closesAt: string | null;
  /** Publicação dos resultados digitada (formatada). */
  resultsAt: string;
};

export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  conflict?: ScheduleConflict;
};

/** Leitura de um link de loja no cadastro de jogos. Falha da loja nunca é erro: vira `notice`. */
export type GameLinkLookupDTO = {
  store: StoreId;
  storeName: string;
  /** Link normalizado (o que será gravado). */
  url: string;
  externalId: string | null;
  /** Há leitura automática para este link. */
  automatic: boolean;
  suggestion: { name: string | null; coverUrl: string | null; coverStyle: "wide" | "icon" } | null;
  notice: null | "manual_store" | "unrecognized" | "unavailable" | "partial";
  /** Mesmo link (loja + identificador) em outro jogo: bloqueia o salvamento. */
  duplicate: { id: number; name: string } | null;
  /** Outro jogo com o mesmo nome: só um aviso. */
  sameName: { id: number; name: string } | null;
};

/** Resultado da busca de um link no cadastro rápido de jogo. */
export type SteamLookupDTO = {
  appId: number;
  /** `null`: não foi possível obter o nome na Steam. */
  name: string | null;
  coverUrl: string;
  /** Jogo já cadastrado com o mesmo appId. */
  duplicate: { id: number; name: string } | null;
};
