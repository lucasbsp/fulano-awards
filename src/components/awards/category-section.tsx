import { CheckIcon, ChevronDownIcon, SkipForwardIcon } from "lucide-react";
import Image from "next/image";
import { useId } from "react";
import { CategoryArt } from "@/components/awards/category-art";
import { GameCover } from "@/components/game-cover";
import { NomineeList } from "@/components/awards/nominee-carousel";
import {
  categoryBandStyle,
  categoryCardStyle,
} from "@/components/awards/theme";
import { Button } from "@/components/ui/button";
import type { CategoryDTO, NomineeDTO, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const thumbClass =
  "transition-transform duration-300 group-hover:scale-105 group-has-focus-visible:scale-105 motion-reduce:transform-none motion-reduce:transition-none";

type Props = {
  /** `nominees` pode vir filtrado pela busca. */
  category: CategoryDTO;
  /** Posição no catálogo completo: define as cores. */
  tone: number;
  open: boolean;
  status: VotingStatus;
  votedGame: NomineeDTO | undefined;
  /** Pulada e ainda sem voto, com a votação aberta. */
  skipped: boolean;
  busy: boolean;
  /** Última categoria visível: pular só fecha. */
  last: boolean;
  onToggle: () => void;
  onSkip: () => void;
  onVote: (gameId: number) => void;
  onRemoveVote: () => void;
};

/** Altura de um bloco do banner (a mesma de `h-90`). */
const BANNER_HEIGHT = 360;

/**
 * Fundo da faixa, preso no topo e com blocos de altura fixa, para não ampliar nem
 * se mexer quando a seção abre. Sem repetir, um degradê leva até a cor da categoria.
 */
function BandBanner({ src, repeat }: { src: string; repeat: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
      {repeat ? (
        <RepeatedImage src={src} />
      ) : (
        <div className="relative h-90">
          <Image src={src} alt="" fill sizes="100vw" className="object-cover" />
          <span className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-transparent to-(--band)" />
        </div>
      )}
    </div>
  );
}

/**
 * Repete a imagem na vertical com um único elemento de imagem: um download e o
 * mesmo DOM para qualquer altura de seção. Cada bloco corta como o `object-cover`
 * (`slice`). A URL vai no atributo `href`, nunca em CSS.
 */
function RepeatedImage({ src }: { src: string }) {
  const patternId = useId();
  return (
    <svg focusable="false" className="size-full">
      <defs>
        <pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width="100%"
          height={BANNER_HEIGHT}
        >
          <image
            href={src}
            width="100%"
            height={BANNER_HEIGHT}
            preserveAspectRatio="xMidYMid slice"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

export function CategorySection({
  category,
  tone,
  open,
  status,
  votedGame,
  skipped,
  busy,
  last,
  onToggle,
  onSkip,
  onVote,
  onRemoveVote,
}: Props) {
  const panelId = `indicados-${category.id}`;
  const titleId = `titulo-${category.id}`;
  const total = category.nominees.length;
  // Depois do voto vale a capa do jogo; antes, a imagem própria, se houver.
  const thumbUrl = votedGame?.imageUrl || category.imageUrl;
  // Pulada e fechada: a miniatura fica apagada; aberta, a cor volta.
  const dimmed = skipped && !open;
  const imageClass = cn(thumbClass, dimmed && "grayscale");

  return (
    <section
      id={category.slug}
      aria-labelledby={titleId}
      className={cn(
        "scroll-mt-2 border-b-8 border-background px-3 py-6 max-sm:pr-[18px] sm:px-4 sm:py-12",
        category.bannerUrl && "relative isolate",
      )}
      style={categoryBandStyle(
        tone,
        category.color,
        category.bannerUrl !== null,
      )}
    >
      {category.bannerUrl && (
        <BandBanner src={category.bannerUrl} repeat={category.bannerRepeat} />
      )}
      <div
        className="awards-3d mx-auto max-w-[1200px] border border-(--edge) px-3.5 pt-4 pb-5 text-white sm:px-10 sm:py-6"
        style={categoryCardStyle(tone, category.color)}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10">
          <div className="min-w-0 flex-1">
            {/* Selo de situação. Encerrada a votação, já não há o que "faltar". */}
            {votedGame ? (
              <p className="mb-3 inline-flex items-center gap-1.5 border-2 border-[#1b1b1b] bg-primary px-3 py-1 text-[0.8125rem] font-black tracking-[0.08em] text-primary-foreground uppercase shadow-[3px_3px_0_var(--edge)]">
                <CheckIcon aria-hidden className="size-3.5" strokeWidth={4} />
                Votado
              </p>
            ) : skipped ? (
              <p className="mb-3 inline-flex items-center gap-1.5 border-2 border-[#1b1b1b] bg-[#c9cdd2] px-3 py-1 text-[0.8125rem] font-black tracking-[0.08em] text-[#1b1b1b] uppercase shadow-[3px_3px_0_var(--edge)]">
                <SkipForwardIcon
                  aria-hidden
                  className="size-3.5"
                  strokeWidth={3}
                />
                Pulada
              </p>
            ) : (
              status === "open" && (
                <p className="mb-3 inline-block border-2 border-dashed border-white/70 px-3 py-1 text-[0.8125rem] font-black tracking-[0.08em] uppercase">
                  Falta votar
                </p>
              )
            )}
            <h2
              id={titleId}
              // Recebe o foco quando a pessoa pula para esta categoria.
              tabIndex={-1}
              className="rounded-sm text-[clamp(1.5rem,3vw,2rem)] leading-[1.1] font-black break-words uppercase outline-none [text-shadow:3px_3px_0_var(--edge)] focus-visible:ring-3 focus-visible:ring-ring"
            >
              {category.name}
            </h2>
            {category.description && (
              <p className="mt-2 text-base">{category.description}</p>
            )}
            {skipped && (
              <p className="mt-2.5 text-sm">
                Você pulou esta categoria. Dá para votar até o encerramento.
              </p>
            )}
            {votedGame && (
              <p className="mt-2.5 text-sm">
                Seu voto:{" "}
                <strong className="text-primary">{votedGame.name}</strong>
                {status === "open" && (
                  <>
                    <span aria-hidden> · </span>
                    {/* A margem negativa amplia o alvo de toque sem aumentar a linha. */}
                    <button
                      type="button"
                      onClick={() => {
                        // O botão some junto com o voto: o foco vai para o título.
                        document
                          .getElementById(titleId)
                          ?.focus({ preventScroll: true });
                        onRemoveVote();
                      }}
                      disabled={busy}
                      aria-label={`Remover voto em ${category.name}`}
                      className="-my-2.5 inline-block max-sm:-my-3 max-sm:py-3 cursor-pointer rounded-sm px-1 py-2.5 text-white/80 underline underline-offset-4 outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50"
                    >
                      Remover voto
                    </button>
                  </>
                )}
              </p>
            )}
          </div>

          {/* O invólucro não corta a etiqueta que sai pela borda da miniatura. */}
          <div className="relative w-full shrink-0 self-center sm:w-[330px]">
            <div
              className={cn(
                "group relative flex aspect-[11/5] w-full items-end justify-center overflow-hidden bg-[#1b1b1b] pb-3",
                votedGame
                  ? "border-4 border-primary"
                  : skipped
                    ? "border-[3px] border-dashed border-[#c9cdd2]"
                    : "border-[3px] border-black/55",
              )}
            >
              {votedGame?.imageUrl ? (
                <GameCover
                  src={votedGame.imageUrl}
                  alt=""
                  coverStyle={votedGame.coverStyle}
                  size="sm"
                  sizes="330px"
                  className="absolute inset-0 size-full aspect-auto"
                  imgClassName={imageClass}
                  // O ícone fica inteiro acima do botão "Ver os indicados".
                  iconBoxClassName="top-2 bottom-16"
                />
              ) : thumbUrl ? (
                <Image
                  src={thumbUrl}
                  alt=""
                  fill
                  sizes="330px"
                  className={cn("object-cover", imageClass)}
                />
              ) : (
                <CategoryArt
                  id={category.id}
                  slug={category.slug}
                  className={cn("absolute inset-0 size-full", imageClass)}
                />
              )}
              {/*
                Filtro escuro, que clareia um pouco no hover e no foco. Depois do voto,
                só a parte de baixo escurece, para a capa escolhida aparecer.
              */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-0",
                  votedGame
                    ? "bg-linear-to-b from-transparent from-40% to-black/80"
                    : cn(
                        "transition-colors group-hover:bg-black/30 group-has-focus-visible:bg-black/30",
                        dimmed ? "bg-black/60" : "bg-black/45",
                      ),
                )}
              />
              {/* O invólucro posiciona: o Button desloca a si mesmo ao ser pressionado. */}
              <div className="relative">
                <Button
                  onClick={onToggle}
                  aria-expanded={open}
                  aria-controls={panelId}
                  aria-describedby={titleId}
                  className="awards-thumb-button h-auto min-h-11 gap-2 px-4.5"
                >
                  {open
                    ? "Recolher"
                    : total === 1
                      ? "Ver o indicado"
                      : `Ver os ${total} indicados`}
                  <ChevronDownIcon
                    aria-hidden
                    strokeWidth={3}
                    className={cn("transition-transform", open && "rotate-180")}
                  />
                </Button>
              </div>
            </div>
            {votedGame && (
              <span
                aria-hidden
                className="absolute -top-3 -right-2 rotate-4 border-2 border-[#1b1b1b] bg-primary px-2.5 py-1 text-xs font-black text-primary-foreground uppercase"
              >
                Seu voto
              </span>
            )}
          </div>
        </div>

        <div id={panelId} hidden={!open}>
          {open &&
            (total === 0 ? (
              <p className="pt-6 text-center">Nenhum jogo indicado ainda.</p>
            ) : (
              <NomineeList
                category={category}
                status={status}
                votedId={votedGame?.id}
                busy={busy}
                onVote={onVote}
                onRemoveVote={onRemoveVote}
              />
            ))}
          {open && (
            <div className="mt-6 flex justify-center border-t border-white/15 pt-5">
              <Button
                variant="outline"
                onClick={onSkip}
                aria-describedby={titleId}
                className="h-10 max-sm:h-11 w-full cursor-pointer rounded-sm border-2 px-4 font-bold text-white hover:text-white sm:w-auto dark:border-white/40 dark:bg-black/20 dark:hover:border-white dark:hover:bg-black/40"
              >
                {/* Com voto dado, seguir adiante não é "pular". */}
                {votedGame
                  ? last
                    ? "Fechar"
                    : "Próximo"
                  : last
                    ? "Pular e fechar"
                    : "Pular categoria"}
                <SkipForwardIcon aria-hidden />
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
