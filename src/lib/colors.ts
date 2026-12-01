// Cores escolhidas no admin. Puro: usado no servidor e no navegador.
// Só `#rrggbb` passa: é isso que permite colocar o valor em CSS com segurança.

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const SITE_BACKGROUND = "#1b1b1b";
export const DEFAULT_PRIMARY_COLOR = "#ffd979";
export const DEFAULT_ACCENT_COLOR = "#e96f7e";

const DARK_TEXT = "#111111";
const LIGHT_TEXT = "#ffffff";

/** Mínimo de contraste para texto comum (WCAG AA). */
export const MIN_TEXT_CONTRAST = 4.5;

/** `#rrggbb` em minúsculas, ou `null` para qualquer outra coisa. */
export function normalizeHex(value: unknown): string | null {
  return typeof value === "string" && HEX_COLOR.test(value) ? value.toLowerCase() : null;
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste do WCAG: de 1 (iguais) a 21 (preto e branco). */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Mistura `color` com `other`; `weight` é a parte de `other` (0 a 1). */
export function mix(color: string, other: string, weight: number): string {
  const to = channels(other);
  return `#${channels(color)
    .map((value, i) =>
      Math.round(value + (to[i] - value) * weight)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Texto escuro ou claro sobre a cor, o que tiver mais contraste. */
export function readableTextOn(background: string): string {
  return contrastRatio(background, DARK_TEXT) >= contrastRatio(background, LIGHT_TEXT)
    ? DARK_TEXT
    : LIGHT_TEXT;
}

/** Caixa e sombra de uma categoria, derivadas da cor da faixa. */
export function categoryShades(band: string): { card: string; edge: string } {
  // O texto da caixa é claro (branco e cor primária): cores claras escurecem mais.
  let card = mix(band, "#000000", 0.5);
  while (contrastRatio(card, LIGHT_TEXT) < 7) card = mix(card, "#000000", 0.1);
  return { card, edge: mix(card, "#000000", 0.45) };
}

/** Cores do topo derivadas da cor da edição. Sem cor, as originais. */
export function editionTones(accent: string | null): {
  fill: string;
  /** Contorno do título, dos enfeites e da etiqueta. */
  outline: string;
  /** Texto da etiqueta, sobre `fill`. */
  label: string;
} {
  const color = normalizeHex(accent);
  if (!color) return { fill: DEFAULT_ACCENT_COLOR, outline: "#4d1030", label: "#33081f" };

  const shadow = mix(color, "#000000", 0.67);
  // Cor muito escura: o contorno passa a ser claro, para o título não sumir.
  const outline = contrastRatio(color, shadow) >= 2.5 ? shadow : mix(color, "#ffffff", 0.85);
  const deep = mix(color, "#000000", 0.78);
  const label = contrastRatio(color, deep) >= MIN_TEXT_CONTRAST ? deep : readableTextOn(color);
  return { fill: color, outline, label };
}

/**
 * CSS que troca a cor primária do site. Devolve `null` sem cor válida: nada fora
 * de `#rrggbb` chega ao <style>.
 */
export function primaryColorCss(value: unknown): string | null {
  const color = normalizeHex(value);
  if (!color) return null;
  const text = readableTextOn(color);
  // `:root:root` vence o `:root` do globals.css em qualquer ordem de carregamento.
  return `:root:root{--primary:${color};--primary-foreground:${text};--ring:${color};--chart-1:${color};--sidebar-primary:${color};--sidebar-primary-foreground:${text};--sidebar-ring:${color}}`;
}
