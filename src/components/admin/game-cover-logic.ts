// Lógica pura da escolha de capa e do formato da capa (sem React, testável).
import { deStore, type LinkSuggestion } from "@/components/admin/game-links-logic";
import { steamHeaderUrl } from "@/lib/steam";
import type { CoverStyle } from "@/lib/stores";

/** Proporção (largura/altura) que ainda conta como "quase quadrada". */
export const SQUARE_MIN_RATIO = 0.8;
export const SQUARE_MAX_RATIO = 1.25;

export type CoverOption = {
  id: string;
  kind: "keep" | "store" | "upload";
  label: string;
  /** Endereço da imagem da opção; `null` no envio de arquivo. */
  url: string | null;
  /** Formato sugerido pela opção. */
  coverStyle: CoverStyle | null;
};

export const KEEP_ID = "keep";
export const UPLOAD_ID = "upload";

export function isSquareish(width: number, height: number): boolean {
  if (!(width > 0) || !(height > 0)) return false;
  const ratio = width / height;
  return ratio >= SQUARE_MIN_RATIO && ratio <= SQUARE_MAX_RATIO;
}

/**
 * Opções de capa: manter a atual (edição), uma por loja que trouxe imagem, a capa padrão
 * da Steam (jogo novo com link Steam, mesmo sem leitura) e o envio de arquivo.
 */
export function buildCoverOptions(input: {
  current: { url: string; coverStyle: CoverStyle } | null;
  suggestions: LinkSuggestion[];
  /** Só para jogo novo: a capa padrão da Steam vale mesmo sem leitura. */
  steamAppId: number | null;
}): CoverOption[] {
  const options: CoverOption[] = [];
  if (input.current) {
    options.push({
      id: KEEP_ID,
      kind: "keep",
      label: "Manter a atual",
      url: input.current.url,
      coverStyle: input.current.coverStyle,
    });
  }
  const seen = new Set<string>();
  for (const item of input.suggestions) {
    if (!item.coverUrl || seen.has(item.coverUrl)) continue;
    seen.add(item.coverUrl);
    options.push({
      id: `store:${item.key}`,
      kind: "store",
      label: `Capa ${deStore(item.store)}`,
      url: item.coverUrl,
      coverStyle: item.coverStyle,
    });
  }
  const hasSteamSuggestion = input.suggestions.some((item) => item.store === "steam" && item.coverUrl);
  if (input.steamAppId !== null && !hasSteamSuggestion) {
    options.push({
      id: "store:steam-default",
      kind: "store",
      label: "Capa da Steam",
      url: steamHeaderUrl(input.steamAppId),
      coverStyle: "wide",
    });
  }
  options.push({ id: UPLOAD_ID, kind: "upload", label: "Enviar arquivo", url: null, coverStyle: null });
  return options;
}

/** A escolha da pessoa, se ainda existe; senão manter a atual, a primeira loja ou o envio. */
export function pickCover(options: CoverOption[], chosenId: string | null): CoverOption {
  return (
    options.find((option) => option.id === chosenId) ??
    options.find((option) => option.kind === "keep") ??
    options.find((option) => option.kind === "store") ??
    options[options.length - 1]
  );
}

/** Valores de `coverSource` e `coverUrl` enviados ao servidor. */
export function coverFields(option: CoverOption): { coverSource: "keep" | "store" | "upload"; coverUrl: string } {
  return {
    coverSource: option.kind,
    coverUrl: option.kind === "store" ? (option.url ?? "") : "",
  };
}

/**
 * Formato da capa. Ordem: escolha manual; capa mantida (o formato salvo vale, sem
 * adivinhar); imagem quadrada (vira "icon" sozinho); sugestão da loja; "wide".
 */
export function resolveCoverStyle(input: {
  manual: CoverStyle | null;
  option: CoverOption;
  squareImage: boolean;
}): { style: CoverStyle; auto: boolean } {
  if (input.manual) return { style: input.manual, auto: false };
  if (input.option.kind === "keep") return { style: input.option.coverStyle ?? "wide", auto: false };
  if (input.squareImage) return { style: "icon", auto: true };
  if (input.option.kind === "store") return { style: input.option.coverStyle ?? "wide", auto: false };
  return { style: "wide", auto: false };
}

export const AUTO_STYLE_NOTE = "Escolhido sozinho porque a imagem é quadrada. Pode trocar.";
