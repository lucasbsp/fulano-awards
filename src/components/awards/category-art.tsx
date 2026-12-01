// Arte própria por categoria (SVG inline), sem arte de terceiros. Tudo é função
// pura de id + slug (igual no servidor e no cliente) e só usa cores chapadas:
// sem <defs>, não há id de SVG para colidir.
import type { ReactNode } from "react";

type Palette = {
  sky: string;
  glow: string;
  ground: string;
  main: string;
  accent: string;
  ink: string;
};

const palettes: Palette[] = [
  { sky: "#2b1b5e", glow: "#4a2f94", ground: "#1a1040", main: "#ffd979", accent: "#ff6f91", ink: "#120a2e" },
  { sky: "#0f5d6b", glow: "#17828f", ground: "#093c47", main: "#ffe8b0", accent: "#ff8a5c", ink: "#052730" },
  { sky: "#a8324a", glow: "#d1495b", ground: "#6d1b30", main: "#ffe3a3", accent: "#5fd3c6", ink: "#3c0c19" },
  { sky: "#1f6b45", glow: "#2f8f5b", ground: "#10432b", main: "#f4f1d0", accent: "#ffb344", ink: "#08281a" },
  { sky: "#c4661f", glow: "#e68a2e", ground: "#7d3a12", main: "#fff1c7", accent: "#4b3aa8", ink: "#3f1c08" },
  { sky: "#1d3f8f", glow: "#2e5cc0", ground: "#112659", main: "#a8f0ff", accent: "#ffcf4d", ink: "#0a1636" },
  { sky: "#7a2a7d", glow: "#a13c9e", ground: "#4a1550", main: "#ffd1f0", accent: "#7ee08a", ink: "#2a0a2e" },
];

const star = "M0-10l2.5 7.5L10 0 2.5 2.5 0 10-2.5 2.5-10 0-2.5-2.5z";

/** Amplia o desenho principal e o traz para o centro; `y` é o meio dele na cena. */
const enlarge = (scale: number, y: number) =>
  `translate(165 75) scale(${scale}) translate(-165 ${-y})`;

// O botão fica na base do quadro (330x150), por cima do pé do desenho.
const scenes: ((p: Palette) => ReactNode)[] = [
  // troféu no pódio
  (p) => (
    <>
      <path d="M60 150v-38h60V92h90v34h60v24z" fill={p.ground} />
      <g transform={enlarge(1.5, 61)}>
        <path d="M137 18h56v8h18v10c0 12-9 20-21 21-4 8-10 13-17 15v8h13v12h-42V80h13v-8c-7-2-13-7-17-15-12-1-21-9-21-21V26h18z" fill={p.main} stroke={p.ink} strokeWidth={3} strokeLinejoin="round" />
        <path d="M165 28l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill={p.accent} />
      </g>
      <g fill={p.accent}>
        <path d="M70 30l12 4-4 11-12-4zM250 22l11-6 6 11-11 6zM96 70h10v10H96zM232 64l12 6-6 10z" />
      </g>
    </>
  ),
  // foguete e planeta
  (p) => (
    <>
      <circle cx="262" cy="46" r="30" fill={p.accent} />
      <ellipse cx="262" cy="46" rx="48" ry="10" fill="none" stroke={p.main} strokeWidth={4} transform="rotate(-18 262 46)" />
      <circle cx="64" cy="108" r="54" fill={p.ground} />
      <circle cx="46" cy="90" r="9" fill={p.ink} opacity=".5" />
      <g transform="translate(160 72) rotate(40) scale(1.35)" stroke={p.ink} strokeWidth={3} strokeLinejoin="round">
        <path d="M-12 30L0 62l12-32z" fill={p.accent} />
        <path d="M-16 8l-18 24v10l22-10zM16 8l18 24v10L12 32z" fill={p.accent} />
        <path d="M0-48c14 12 20 28 18 46l-4 34h-28l-4-34c-2-18 4-34 18-46z" fill={p.main} />
        <circle cy="-10" r="9" fill={p.glow} />
      </g>
    </>
  ),
  // controle de videogame
  (p) => (
    <>
      <path d="M0 112l82-40 83 40 83-40 82 40v38H0z" fill={p.ground} />
      <g transform="translate(165 45) rotate(-8) scale(1.45)">
        <path d="M-46-30h92c22 0 34 24 38 52 3 22-18 30-32 12l-14-18h-76l-14 18c-14 18-35 10-32-12 4-28 16-52 38-52z" fill={p.main} stroke={p.ink} strokeWidth={4} strokeLinejoin="round" />
        <path d="M-47-17h11v10h10V4h-10v10h-11V4h-10V-7h10z" fill={p.ink} />
        <circle cx="42" cy="-13" r="7" fill={p.accent} />
        <circle cx="56" cy="1" r="7" fill={p.glow} />
        <circle cx="28" cy="1" r="7" fill={p.glow} />
        <circle cx="42" cy="15" r="7" fill={p.accent} />
        <path d="M-12-6h8M4-6h8" stroke={p.ink} strokeWidth={4} strokeLinecap="round" />
      </g>
    </>
  ),
  // castelo entre montanhas
  (p) => (
    <>
      <circle cx="262" cy="34" r="22" fill={p.main} />
      <path d="M-10 150L66 46l56 76 28-30 60 58z" fill={p.glow} />
      <path d="M150 150l92-86 98 86z" fill={p.glow} />
      <path d="M0 150v-30c50-24 100-4 165-18s110-6 165 14v34z" fill={p.ground} />
      <g transform="translate(165 64) scale(1.2) translate(-165 -57)">
      <g fill={p.ink}>
        <path d="M128 108V50h-4V36h7v7h6v-7h7v7h6v-7h7v14h-4v22h24V50h-4V36h7v7h6v-7h7v7h6v-7h7v14h-4v58z" />
        <path d="M150 72V44l15-24 15 24v28z" />
      </g>
      <path d="M165 20V6l18 5-18 6z" fill={p.accent} />
      <path d="M156 108V92a9 9 0 0118 0v16z" fill={p.accent} />
      <path d="M135 62h7v10h-7zM188 62h7v10h-7zM161 52h8v11h-8z" fill={p.main} />
      </g>
    </>
  ),
  // corrida: pista e bandeira quadriculada
  (p) => (
    <>
      <path d="M95 70a70 70 0 01140 0z" fill={p.accent} />
      <path d="M0 70h330v80H0z" fill={p.ground} />
      <path d="M148 70h34l108 80H40z" fill={p.ink} />
      <path d="M163 76h4l1 10h-6zM161 96h8l2 18h-12zM157 126h16l3 24h-22z" fill={p.main} />
      <g transform="translate(46 20) rotate(-8)">
        <path d="M0 0v92" stroke={p.ink} strokeWidth={5} strokeLinecap="round" />
        <path d="M2 2h64v40H2z" fill={p.main} />
        <path d="M2 2h16v13H2zM34 2h16v13H34zM18 15h16v14H18zM50 15h16v14H50zM2 29h16v13H2zM34 29h16v13H34z" fill={p.ink} />
      </g>
      <path d="M232 34h46M246 48h58M228 62h34" stroke={p.main} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  // espadas cruzadas e escudo
  (p) => (
    <>
      <path d="M165-60L196 60h-62zM330 20L205 78l-9-30zM0 20l125 58 9-30z" fill={p.glow} />
      <path d="M0 150v-34l55-12 50 20 60-14 60 14 50-20 55 12v34z" fill={p.ground} />
      <g transform={enlarge(1.4, 55)}>
      {[45, -45].map((angle) => (
        <g key={angle} transform={`translate(165 52) rotate(${angle})`} stroke={p.ink} strokeWidth={3} strokeLinejoin="round">
          <path d="M-7 18v-72L0-66l7 12v72z" fill={p.main} />
          <path d="M-20 18h40v10h-40z" fill={p.accent} />
          <path d="M-5 28h10v22H-5z" fill={p.accent} />
        </g>
      ))}
      <path d="M135 24h60v28c0 24-14 38-30 46-16-8-30-22-30-46z" fill={p.accent} stroke={p.ink} strokeWidth={4} strokeLinejoin="round" />
      <path d="M165 37l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill={p.main} />
      </g>
    </>
  ),
  // quebra-cabeça de blocos caindo
  (p) => (
    <>
      <path d="M0 124h330v26H0z" fill={p.ground} />
      <g stroke={p.ink} strokeWidth={3} strokeLinejoin="round">
        <path d="M42 100h24v24H42zM66 100h24v24H66zM66 76h24v24H66zM90 100h24v24H90z" fill={p.accent} />
        <path d="M216 100h24v24h-24zM240 100h24v24h-24zM264 100h24v24h-24zM264 76h24v24h-24z" fill={p.main} />
        <path d="M114 100h24v24h-24zM192 100h24v24h-24z" fill={p.glow} />
        <g transform="translate(165 28) rotate(12)">
          <path d="M-36-24h24V0h-24zM-12-24h24V0h-24zM-12 0h24v24h-24zM12 0h24v24H12z" fill={p.main} />
        </g>
        <path d="M54 18h22v22H54zM76 18h22v22H76z" fill={p.glow} />
        <path d="M244 14h22v22h-22zM244 36h22v22h-22z" fill={p.accent} />
      </g>
      <path d="M142 82v14M166 86v18M192 78v14" stroke={p.main} strokeWidth={4} strokeLinecap="round" opacity=".6" />
    </>
  ),
  // fliperama: alienígena em pixels e nave
  (p) => (
    <>
      <path d="M0 118h330M0 134h330M165 106L40 150M165 106l125 44M165 106v44M0 106h330" stroke={p.glow} strokeWidth={2} />
      <path transform={enlarge(1.45, 61)} d="M129 20h12v12h-12zM189 20h12v12h-12zM141 32h12v12h-12zM177 32h12v12h-12zM129 44h72v12h-72zM117 56h24v12h-24zM153 56h24v12h-24zM189 56h24v12h-24zM105 68h120v12H105zM105 80h12v12h-12zM129 80h72v12h-72zM213 80h12v12h-12zM141 92h18v10h-18zM171 92h18v10h-18z" fill={p.main} />
      <path d="M44 78h8v8h8v8h8v16H28V94h8v-8h8zM48 52h4v16h-4zM48 26h4v12h-4z" fill={p.accent} />
      <path d="M262 30h16v8h8v16h-8v8h-4v-8h-8v8h-4v-8h-8V38h8z" fill={p.accent} />
    </>
  ),
  // fones de ouvido e notas musicais
  (p) => (
    <>
      <g fill={p.ground}>
        <path d="M12 96h16v54H12zM36 72h16v78H36zM60 108h16v42H60zM84 88h16v62H84zM230 92h16v58h-16zM254 110h16v40h-16zM278 68h16v82h-16zM302 100h16v50h-16z" />
      </g>
      <g transform={enlarge(1.35, 59)}>
      <path d="M122 70V58a43 43 0 0186 0v12" fill="none" stroke={p.main} strokeWidth={11} />
      <g fill={p.accent} stroke={p.ink} strokeWidth={3}>
        <rect x="108" y="58" width="30" height="46" rx="12" />
        <rect x="192" y="58" width="30" height="46" rx="12" />
      </g>
      </g>
      <g fill={p.main}>
        <circle cx="60" cy="52" r="9" />
        <path d="M65 52V18l22 8v9l-17-6v23z" />
        <circle cx="250" cy="56" r="8" />
        <circle cx="280" cy="50" r="8" />
        <path d="M254 56V24l34-8v34h-4V27l-26 6v23z" />
      </g>
    </>
  ),
];

/** FNV-1a: número estável a partir de um texto. */
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  return value >>> 0;
}

/** Estrelas e pontos do fundo, espalhados conforme o slug. */
function sparkles(slug: string) {
  return Array.from({ length: 9 }, (_, i) => {
    const seed = hash(`${slug}:${i}`);
    return {
      // Uma coluna por item, para não amontoar.
      x: i * 36 + 8 + (seed % 24),
      y: 8 + ((seed >>> 8) % 74),
      scale: (4 + ((seed >>> 16) % 6)) / 10,
      isStar: i % 2 === 0,
    };
  });
}

type Props = { id: number; slug: string; className?: string };

export function CategoryArt({ id, slug, className }: Props) {
  // Ids são sequenciais: categorias criadas em seguida mudam de cena e de cores.
  // 9 cenas x 7 paletas (primos entre si) = 63 combinações antes de repetir.
  const scene = id % scenes.length;
  const palette = palettes[id % palettes.length];

  return (
    <svg
      aria-hidden
      focusable="false"
      data-scene={scene}
      viewBox="0 0 330 150"
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <rect width="330" height="150" fill={palette.sky} />
      <circle cx="165" cy="62" r="92" fill={palette.glow} opacity=".55" />
      <circle cx="165" cy="62" r="60" fill={palette.glow} />
      {sparkles(slug).map((item, index) => (
        <path
          key={index}
          d={item.isStar ? star : "M-4 0a4 4 0 108 0 4 4 0 10-8 0z"}
          fill={palette.main}
          opacity=".55"
          transform={`translate(${item.x} ${item.y}) scale(${item.scale})`}
        />
      ))}
      {scenes[scene](palette)}
    </svg>
  );
}
