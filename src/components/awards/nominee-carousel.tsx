"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { GameCard } from "@/components/awards/game-card";
import { carouselArrowClass } from "@/components/awards/theme";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Input } from "@/components/ui/input";
import { initialSlide } from "@/lib/carousel";
import { normalizeText } from "@/lib/search";
import type { CategoryDTO, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  category: CategoryDTO;
  status: VotingStatus;
  votedId: number | undefined;
  busy: boolean;
  onVote: (gameId: number) => void;
  onRemoveVote: () => void;
};

/** No cabeçalho as setas entram no fluxo, sem cobrir os cartões. */
const arrowClass = cn(carouselArrowClass, "static my-0 max-sm:size-11");

/** A partir de quantos indicados a categoria ganha a própria busca. */
const SEARCH_FROM = 6;

/**
 * Os indicados de uma categoria: busca (se forem muitos), contagem e setas na
 * mesma linha, quando cabem, e o carrossel em uma fileira só.
 */
export function NomineeList({
  category,
  status,
  votedId,
  busy,
  onVote,
  onRemoveVote,
}: Props) {
  const [query, setQuery] = useState("");
  const total = category.nominees.length;
  const searchable = total >= SEARCH_FROM;
  const term = searchable ? normalizeText(query) : "";
  const nominees = term
    ? category.nominees.filter((game) =>
        normalizeText(game.name).includes(term),
      )
    : category.nominees;
  const shown = nominees.length;
  const found =
    shown === 0
      ? "Nenhum jogo encontrado."
      : shown === 1
        ? "1 jogo encontrado."
        : `${shown} jogos encontrados.`;

  // A posição inicial é fixada por lista: se acompanhasse o voto, o Embla
  // reiniciaria e pularia. Lista nova (busca) recalcula.
  const listKey = nominees.map((game) => game.id).join();
  const [start, setStart] = useState(() => ({
    listKey,
    index: initialSlide(nominees, votedId),
  }));
  if (start.listKey !== listKey) {
    setStart({ listKey, index: initialSlide(nominees, votedId) });
  }

  return (
    // O carrossel envolve o cabeçalho e não é recriado: o campo mantém o foco.
    <Carousel
      opts={{
        align: "start",
        startIndex: start.index,
        breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
      }}
      aria-label={`Indicados em ${category.name}`}
      aria-roledescription="carrossel"
      className={cn(
        // `clip` impede o foco de rolar a janela por baixo do Embla, que já traz
        // à vista o cartão alcançado com Tab.
        "-mb-1.5 [&>[data-slot=carousel-content]]:overflow-clip",
        total > 1 ? "pt-5" : "pt-4.5",
      )}
    >
      {total > 1 && (
        <div className="mb-1.5 flex flex-wrap items-center gap-x-4 gap-y-3">
          {searchable && (
            <search className="relative block w-full sm:w-80">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/70"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={`Buscar jogo em ${category.name}`}
                placeholder="Buscar jogo nesta categoria"
                className="h-11 rounded-sm border-2 pr-11 pl-9 text-base text-white placeholder:text-white/60 md:text-base dark:border-white/30 dark:bg-black/25 [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Limpar busca"
                  onClick={() => setQuery("")}
                  className="absolute top-1.5 right-1.5"
                >
                  <XIcon />
                </Button>
              )}
              <p role="status" className="sr-only">
                {term ? found : ""}
              </p>
            </search>
          )}
          {shown > 0 && (
            <p className="text-sm text-white/80">
              {shown} {shown === 1 ? "indicado" : "indicados"}
            </p>
          )}
          {shown > 1 && (
            <div className="ml-auto flex min-h-10 items-center gap-2">
              <CarouselPrevious
                aria-label="Indicados anteriores"
                className={arrowClass}
              />
              <CarouselNext
                aria-label="Próximos indicados"
                className={arrowClass}
              />
            </div>
          )}
        </div>
      )}
      {shown === 0 ? (
        <p aria-hidden className="py-6 text-center">
          Nenhum jogo encontrado.
        </p>
      ) : (
        // A folga vertical guarda o cartão que sobe no hover. Com `safe`, o
        // conteúdo só fica centralizado quando cabe inteiro.
        <CarouselContent key={listKey} className="justify-center-safe py-1.5">
          {nominees.map((game) => (
            <CarouselItem
              key={game.id}
              aria-roledescription="item"
              className="basis-[83%] sm:basis-[45%] lg:basis-[31%]"
            >
              <GameCard
                game={game}
                categoryName={category.name}
                status={status}
                voted={votedId === game.id}
                busy={busy}
                onVote={() => onVote(game.id)}
                onRemoveVote={onRemoveVote}
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      )}
    </Carousel>
  );
}
