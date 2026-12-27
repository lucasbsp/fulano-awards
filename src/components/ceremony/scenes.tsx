import Image from "next/image";
import type { CSSProperties } from "react";
import { trophy } from "@/components/awards/awards-hero";
import { GameCover } from "@/components/game-cover";
import {
  gridColumns,
  joinNames,
  type CeremonyCategory,
  type CeremonyNominee,
} from "@/lib/ceremony";
import { cn } from "@/lib/utils";

// Tudo pensado para 16:9 projetado: os tamanhos acompanham a janela.
const enter = "animate-in fade-in slide-in-from-bottom-6 fill-mode-backwards duration-500 motion-reduce:animate-none";
const pop = "animate-in fade-in zoom-in-75 duration-700 motion-reduce:animate-none";
const kicker = "text-sm font-bold tracking-[0.3em] text-muted-foreground uppercase sm:text-lg";

/** Título com a cor da edição; `--ceremony-*` vêm de quem monta a tela. */
export const titleClass =
  "font-black text-balance wrap-anywhere text-(--ceremony-fill) uppercase [text-shadow:2px_2px_0_var(--ceremony-outline),4px_4px_0_var(--ceremony-outline)]";

export function Opening({
  title,
  logoUrl,
  siteName,
}: {
  title: string;
  logoUrl: string | null;
  siteName: string;
}) {
  return (
    <>
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={siteName}
          width={600}
          height={160}
          loading="eager"
          className={cn("h-[min(16vh,140px)] w-auto max-w-[80vw] object-contain", pop)}
        />
      ) : (
        <svg
          aria-hidden
          viewBox="-28 -24 56 60"
          className={cn("h-[min(18vh,160px)] w-auto text-(--ceremony-fill)", pop)}
        >
          <path fill="currentColor" d={trophy} />
        </svg>
      )}
      <h1 className={cn("text-[clamp(2.25rem,min(8vw,13vh),7rem)] leading-none", titleClass, enter)}>
        {title}
      </h1>
      <p className="text-base tracking-[0.3em] uppercase sm:text-2xl">A noite da premiação</p>
    </>
  );
}

function CategoryTitle({ name }: { name: string }) {
  return (
    <h1 className={cn("text-[clamp(1.75rem,min(5vw,8vh),4rem)] leading-tight", titleClass)}>
      {name}
    </h1>
  );
}

export function Nominees({ category }: { category: CeremonyCategory }) {
  const columns = gridColumns(category.nominees.length);
  return (
    <>
      <p className={kicker}>Os indicados a</p>
      <CategoryTitle name={category.name} />
      <ul
        className="mt-2 grid w-full grid-cols-2 gap-3 sm:max-w-[calc(var(--columns)*min(280px,34vh))] sm:grid-cols-[repeat(var(--columns),minmax(0,1fr))] sm:gap-5"
        style={{ "--columns": columns } as CSSProperties}
      >
        {category.nominees.map((nominee, i) => (
          <li
            key={nominee.id}
            className={cn("overflow-hidden rounded-lg bg-card", enter)}
            style={{ animationDelay: `${i * 150}ms` }}
          >
            <GameCover src={nominee.imageUrl} alt="" coverStyle={nominee.coverStyle} loading="eager" />
            <p className="px-2 py-3 font-bold wrap-anywhere sm:text-lg">{nominee.name}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Suspense({ category }: { category: CeremonyCategory }) {
  return (
    <>
      <CategoryTitle name={category.name} />
      <p className="text-2xl sm:text-4xl">E o prêmio vai para…</p>
      <div
        aria-hidden
        className="size-28 animate-[ceremony-pulse_0.7s_ease-in-out_infinite] rounded-full bg-(--ceremony-fill) motion-reduce:animate-none"
      />
    </>
  );
}

export function Winner({ category }: { category: CeremonyCategory }) {
  const winners = category.nominees.filter((nominee) => nominee.isWinner);
  return (
    <>
      <p className={kicker}>
        {category.name} · {winners.length > 1 ? "Empate" : "Vencedor"}
      </p>
      <ul className="flex w-full flex-wrap items-stretch justify-center gap-6">
        {winners.map((nominee) => (
          <li
            key={nominee.id}
            className={cn(
              "overflow-hidden rounded-lg border-4 border-primary bg-card",
              winners.length > 2 ? "w-[min(300px,100%,42vh)]" : "w-[min(520px,100%,75vh)]",
              pop,
            )}
          >
            <GameCover src={nominee.imageUrl} alt="" coverStyle={nominee.coverStyle} loading="eager" />
            <h1 className="p-4 text-[clamp(1.5rem,min(3.5vw,6vh),2.75rem)] leading-tight font-black wrap-anywhere">
              {nominee.name}
            </h1>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Colunas da grade ao lado do destaque. */
function summaryColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  // Lista compacta: até 30 categorias cabem em 6 linhas, sem rolar.
  if (count <= 18) return 3;
  return count <= 24 ? 4 : 5;
}

/** Acima disso, o resumo troca os cartões com capa grande por cartões com miniatura. */
const MAX_LARGE_CARDS = 9;

/** Capa do vencedor; no empate, as capas dividem o espaço. */
function WinnerCovers({ winners, className }: { winners: CeremonyNominee[]; className?: string }) {
  return (
    <div className={cn("flex gap-0.5 overflow-hidden", className)}>
      {winners.map((nominee) => (
        <div key={nominee.id} className="min-w-0 flex-1">
          <GameCover
            src={nominee.imageUrl}
            alt=""
            coverStyle={nominee.coverStyle}
            loading="eager"
            className="aspect-auto h-full"
          />
        </div>
      ))}
    </div>
  );
}

/** Resumo: a última categoria da ordem (a principal) em destaque, as outras em grade. */
export function Summary({ categories, year }: { categories: CeremonyCategory[]; year: number }) {
  const main = categories[categories.length - 1];
  const others = categories.slice(0, -1);
  const columns = summaryColumns(others.length);
  const rows = Math.max(Math.ceil(others.length / columns), 1);
  const winnersOf = (category: CeremonyCategory) => category.nominees.filter((n) => n.isWinner);
  const compact = others.length > MAX_LARGE_CARDS;

  return (
    <>
      <h1 className={cn("text-[clamp(1.75rem,min(4vw,6vh),3.5rem)] leading-tight", titleClass)}>
        Os vencedores de {year}
      </h1>
      <div
        className={cn(
          "flex w-full flex-col justify-center gap-3 lg:flex-row lg:items-stretch lg:gap-4",
          others.length === 0 ? "max-w-md" : compact ? "max-w-[1800px]" : "max-w-7xl",
        )}
      >
        {main && (
          <div
            className={cn(
              "flex flex-col overflow-hidden rounded-lg border-4 border-primary bg-card",
              others.length > 0 && "lg:shrink-0",
              others.length > 0 && (compact ? "lg:w-[21%]" : "lg:w-[35%]"),
              pop,
            )}
          >
            <WinnerCovers winners={winnersOf(main)} className="aspect-[460/215] w-full" />
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4">
              <p className="text-sm font-bold tracking-widest text-muted-foreground uppercase wrap-anywhere">
                {main.name}
              </p>
              <p
                className={cn(
                  "line-clamp-4 leading-tight font-black text-balance wrap-anywhere text-primary",
                  compact
                    ? "text-[clamp(1.25rem,min(1.9vw,3.4vh),2.25rem)]"
                    : "text-[clamp(1.5rem,min(3vw,5.5vh),2.75rem)]",
                )}
              >
                {joinNames(winnersOf(main).map((n) => n.name))}
              </p>
            </div>
          </div>
        )}
        {compact && (
          <ul
            className="grid min-w-0 flex-1 grid-cols-1 content-center gap-1.5 sm:grid-cols-2 lg:grid-cols-[repeat(var(--columns),minmax(0,1fr))]"
            style={{ "--columns": columns } as CSSProperties}
          >
            {others.map((category, i) => (
              <li
                key={category.id}
                className={cn(
                  "flex items-center gap-2 rounded-md bg-card text-left",
                  columns > 4 ? "p-1" : "p-1.5",
                  enter,
                )}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <WinnerCovers
                  winners={winnersOf(category)}
                  className="aspect-[460/215] w-[clamp(3.5rem,5vw,6rem)] shrink-0 rounded"
                />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[clamp(0.6875rem,min(0.85vw,1.4vh),0.9375rem)] leading-tight font-bold wrap-anywhere text-muted-foreground uppercase">
                    {category.name}
                  </p>
                  <p
                    className={cn(
                      "text-[clamp(0.8125rem,min(1.15vw,1.9vh),1.25rem)] leading-tight font-black wrap-anywhere",
                      rows <= 4 ? "line-clamp-3" : "line-clamp-2",
                    )}
                  >
                    {joinNames(winnersOf(category).map((n) => n.name))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!compact && others.length > 0 && (
          <ul
            className="grid min-w-0 flex-1 grid-cols-2 content-center gap-3 lg:grid-cols-[repeat(var(--columns),minmax(0,1fr))]"
            style={{ "--columns": columns, "--rows": rows } as CSSProperties}
          >
            {others.map((category, i) => (
              <li
                key={category.id}
                className={cn("overflow-hidden rounded-lg bg-card text-left", enter)}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {/* A altura da capa encolhe com o número de linhas, para caber sem rolar. */}
                <WinnerCovers
                  winners={winnersOf(category)}
                  className={cn(
                    "aspect-[460/215] w-full lg:aspect-auto",
                    // Com 3 linhas, capas um pouco menores: sobra altura para nomes longos.
                    rows < 3
                      ? "lg:h-[clamp(2.5rem,calc(52vh/var(--rows)-4rem),8.5rem)]"
                      : "lg:h-[clamp(2.5rem,calc(52vh/var(--rows)-4.75rem),8.5rem)]",
                  )}
                />
                <div className="px-2.5 py-2">
                  <p className="text-[0.6875rem] font-bold tracking-wider text-muted-foreground uppercase wrap-anywhere lg:line-clamp-2 lg:text-xs">
                    {category.name}
                  </p>
                  <p className="leading-tight font-black wrap-anywhere lg:line-clamp-2 lg:text-lg">
                    {joinNames(winnersOf(category).map((n) => n.name))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-lg text-muted-foreground">Obrigado por votar!</p>
    </>
  );
}
