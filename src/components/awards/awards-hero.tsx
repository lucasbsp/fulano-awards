import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Countdown } from "@/components/awards/countdown";
import { DEFAULT_PRIMARY_COLOR, editionTones } from "@/lib/colors";
import { closedNotice } from "@/lib/results-view";
import type { CatalogDTO, VotingStatus } from "@/lib/types";

const statusLabels: Record<VotingStatus, string> = {
  draft: "Em breve",
  open: "Votação aberta",
  closed: "Votação encerrada",
};

export const trophy =
  "M-14-22h28v6h10v6c0 9-6 14-12 15-2 5-5 8-9 9v8h9v8h-24v-8h9v-8c-4-1-7-4-9-9-6-1-12-6-12-15v-6h10z";
const star = "M0-20l5 15 15 5-15 5-5 15-5-15-15-5 15-5z";

/** `accent`: o enfeite acompanha a cor da edição. */
const decorations = [
  { d: trophy, x: 90, y: 70, s: 1.5, r: -14, fill: "accent" },
  { d: star, x: 230, y: 190, s: 1.4, r: 8, fill: "#fff1c7" },
  { d: trophy, x: 190, y: 285, s: 1, r: 12, fill: "#8a6ae0" },
  { d: star, x: 60, y: 235, s: 2, r: 20, fill: "#52c795" },
  // `wideOnly`: sai das faixas estreitas, onde ficaria atrás do título.
  { d: star, x: 330, y: 60, s: 0.9, r: 0, fill: "#8a6ae0", wideOnly: true },
  { d: trophy, x: 1110, y: 85, s: 1.6, r: 13, fill: "#8a6ae0" },
  { d: star, x: 975, y: 55, s: 1.1, r: -10, fill: "#52c795" },
  { d: trophy, x: 1010, y: 270, s: 1.1, r: -9, fill: "accent" },
  { d: star, x: 1140, y: 225, s: 1.9, r: 15, fill: "#fff1c7" },
  { d: star, x: 880, y: 295, s: 0.8, r: 0, fill: "accent" },
];

/** Sem edição não há cor de edição: título creme com contorno marrom. */
const neutralTones = { fill: "#fff1c7", outline: "#5a3d00", label: "#3a2800" };

type HeroFrameProps = {
  neutral?: boolean;
  accentColor: string | null;
  /** Fundo sem imagem; `null` = cor padrão fixa (não acompanha a primária). */
  bannerColor: string | null;
  bannerUrl: string | null;
  as?: "header" | "div";
  /** Faixa estreita (cartão de entrada): menos enfeites. */
  narrow?: boolean;
  className: string;
  children: ReactNode;
};

/** Fundo do topo (banner ou enfeites) com as cores da edição para o que vai por cima. */
export function HeroFrame({
  neutral = false,
  accentColor,
  bannerColor,
  bannerUrl,
  as: Tag = "div",
  narrow = false,
  className,
  children,
}: HeroFrameProps) {
  const tones = neutral ? neutralTones : editionTones(accentColor);
  // Sem edição os enfeites de destaque usam a cor primária.
  const accentFill = neutral ? "var(--primary)" : tones.fill;
  const style = {
    backgroundColor: neutral
      ? "var(--primary)"
      : (bannerColor ?? DEFAULT_PRIMARY_COLOR),
    "--edition": tones.fill,
    "--edition-outline": tones.outline,
    "--edition-label": tones.label,
  } as CSSProperties;

  return (
    <Tag
      className={`relative isolate overflow-hidden text-center ${className}`}
      style={style}
    >
      {bannerUrl ? (
        // O banner substitui o fundo e os enfeites; o filtro ajuda a ler o que fica por cima.
        <>
          <Image
            src={bannerUrl}
            alt=""
            fill
            sizes={narrow ? "(max-width: 552px) 100vw, 520px" : "100vw"}
            loading="eager"
            className="-z-10 object-cover"
          />
          <span aria-hidden className="absolute inset-0 -z-10 bg-black/30" />
        </>
      ) : (
        <svg
          aria-hidden
          viewBox="0 0 1200 340"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 -z-10 size-full"
        >
          <g fill="#fff" opacity="0.35">
            <circle cx="150" cy="150" r="120" />
            <circle cx="1060" cy="180" r="150" />
          </g>
          {decorations
            .filter((item) => !(narrow && item.wideOnly))
            .map((item) => (
              <path
                key={`${item.x}-${item.y}`}
                d={item.d}
                style={{
                  fill: item.fill === "accent" ? accentFill : item.fill,
                }}
                stroke={tones.outline}
                strokeWidth={2}
                transform={`translate(${item.x} ${item.y}) rotate(${item.r}) scale(${item.s})`}
              />
            ))}
        </svg>
      )}
      {children}
    </Tag>
  );
}

/** Título 3D. Só dentro de `HeroFrame`; o tamanho vem de quem usa. */
export function HeroTitle({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <h1
      className={`mx-auto max-w-3xl leading-none font-black text-balance text-(--edition) uppercase [-webkit-text-stroke:3px_var(--edition-outline)] [paint-order:stroke_fill] [text-shadow:2px_2px_0_var(--edition-outline),4px_4px_0_var(--edition-outline),6px_6px_0_var(--edition-outline)] ${className}`}
    >
      {children}
    </h1>
  );
}

type HeroProps = {
  neutral?: boolean;
  title: string;
  /** Texto do selo abaixo do título. */
  label: string;
  accentColor?: string | null;
  bannerColor?: string | null;
  bannerUrl?: string | null;
  /** Abaixo do selo (contagem regressiva). */
  children?: ReactNode;
};

export function Hero({
  title,
  label,
  neutral,
  accentColor = null,
  bannerColor = null,
  bannerUrl = null,
  children,
}: HeroProps) {
  return (
    <HeroFrame
      as="header"
      neutral={neutral}
      accentColor={accentColor}
      bannerColor={bannerColor}
      bannerUrl={bannerUrl}
      className="px-4 py-12 sm:py-20"
    >
      <HeroTitle className="text-4xl break-words sm:text-6xl">
        {title}
      </HeroTitle>
      <p className="awards-3d mx-auto mt-6 w-fit border-2 border-(--edition-outline) bg-(--edition) px-6 py-3 text-base font-bold tracking-widest text-(--edition-label) uppercase [--edge:var(--edition-outline)] sm:text-xl">
        {label}
      </p>
      {children}
    </HeroFrame>
  );
}

export function AwardsHero({
  edition,
}: {
  edition: NonNullable<CatalogDTO>["edition"];
}) {
  const { name, year, votingStatus, accentColor, bannerColor, bannerUrl } =
    edition;
  const title = name.trim().endsWith(String(year)) ? name : `${name} ${year}`;

  return (
    <Hero
      title={title}
      label={statusLabels[votingStatus]}
      accentColor={accentColor}
      bannerColor={bannerColor}
      bannerUrl={bannerUrl}
    >
      <Countdown edition={edition} slot="banner" />
    </Hero>
  );
}

type NoticeProps = {
  /** Para a contagem regressiva dentro da caixa dourada. */
  edition: NonNullable<CatalogDTO>["edition"];
  status: VotingStatus;
  signedIn: boolean;
  voted: number;
  skipped: number;
  total: number;
  /** Revelação ao vivo em andamento. */
  live: boolean;
};

function progressText({
  status,
  signedIn,
  voted,
  skipped,
  total,
}: NoticeProps): string {
  if (signedIn) {
    const progress = `Você votou em ${voted} de ${total} ${total === 1 ? "categoria" : "categorias"}`;
    if (skipped === 0) return progress;
    return `${progress} · ${skipped} ${skipped === 1 ? "pulada" : "puladas"}`;
  }
  return status === "open"
    ? "Entre para votar. Dá para ver os indicados sem entrar."
    : "Entre para ver os seus votos.";
}

/** Caixa dourada de aviso. */
export function NoticeBox({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[900px] rounded-lg border-4 border-primary px-5 py-6 text-center text-base font-bold text-primary uppercase sm:px-10 sm:text-lg">
      {children}
    </div>
  );
}

/** Caixa dourada de aviso e a linha de progresso abaixo do hero. */
export function AwardsNotice(props: NoticeProps) {
  const closed = props.status === "closed" ? closedNotice(props.edition, props.live) : null;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-8">
      <NoticeBox>
        {closed ? (
          <p>
            {closed.text}
            {closed.link && (
              <>
                {" "}
                <Link
                  href="/resultados"
                  className="underline underline-offset-4 hover:text-white"
                >
                  Ver os resultados
                </Link>
              </>
            )}
          </p>
        ) : (
          <p>
            Escolha o seu favorito em cada categoria. Dá para trocar o voto até
            o encerramento.
          </p>
        )}
        <Countdown edition={props.edition} slot="box" />
      </NoticeBox>
      <div className="mt-8 flex flex-col items-center gap-4 text-center text-xl text-primary sm:flex-row sm:justify-between sm:text-left">
        <p role="status">{progressText(props)}</p>
        {props.status === "open" && <p>Comece abaixo.</p>}
      </div>
    </div>
  );
}
