// Paleta e padrões decorativos próprios (SVG inline), sem arte de terceiros.
import type { CSSProperties } from "react";
import { categoryShades } from "@/lib/colors";

const tones = [
  { band: "#eb6786", card: "#862e30", edge: "#48191a" },
  { band: "#86cedd", card: "#17464f", edge: "#0b262b" },
  { band: "#74ae72", card: "#3b5e3e", edge: "#1f3321" },
  { band: "#f5c96a", card: "#61132b", edge: "#340a17" },
  { band: "#8a6ae0", card: "#281452", edge: "#160b2d" },
  { band: "#52c795", card: "#194d39", edge: "#0d2a1f" },
  { band: "#f29b7f", card: "#452138", edge: "#25121e" },
  { band: "#8fa4ee", card: "#1e2d5c", edge: "#101832" },
] as const;

/** Setas amarelas dos carrosséis. */
export const carouselArrowClass =
  "size-10 border-2 border-[#1b1b1b] bg-primary text-primary-foreground hover:bg-white hover:text-[#111] disabled:invisible dark:border-[#1b1b1b] dark:bg-primary dark:hover:bg-white";

const shapes = [
  // estrela de quatro pontas
  "<path d='M30 8l6 16 16 6-16 6-6 16-6-16-16-6 16-6z'/><circle cx='88' cy='86' r='7'/>",
  // anéis
  "<circle cx='32' cy='32' r='18' fill='none' stroke='#000' stroke-width='7'/><circle cx='90' cy='90' r='11' fill='none' stroke='#000' stroke-width='6'/>",
  // triângulos
  "<path d='M30 10l20 36H10z'/><path d='M92 106L78 80h28z'/>",
  // cruzes
  "<path d='M26 14h12v12h12v12H38v12H26V38H14V26h12z'/><path d='M82 78h8v8h8v8h-8v8h-8v-8h-8v-8h8z'/>",
];

function pattern(index: number): string {
  const shape = shapes[index % shapes.length];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120' opacity='.16'>${shape}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * `color` é a cor própria da categoria; sem ela vale a paleta pela posição.
 * Com banner não há enfeites: sobra a cor por baixo, também usada no degradê (`--band`).
 */
export function categoryBandStyle(
  index: number,
  color: string | null,
  hasBanner: boolean,
): CSSProperties {
  const band = color ?? tones[index % tones.length].band;
  if (hasBanner) return { backgroundColor: band, "--band": band } as CSSProperties;
  return { backgroundColor: band, backgroundImage: pattern(index) };
}

/** Cartão de passo da home: cores da paleta pela posição, com a faixa no topo. */
export function stepCardStyle(index: number): CSSProperties {
  const { band, edge } = tones[index % tones.length];
  return { ...categoryCardStyle(index, null), borderColor: `${band} ${edge} ${edge}` };
}

export function categoryCardStyle(index: number, color: string | null): CSSProperties {
  const { card, edge } = color ? categoryShades(color) : tones[index % tones.length];
  return { backgroundColor: card, "--edge": edge } as CSSProperties;
}
