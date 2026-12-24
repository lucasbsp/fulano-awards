"use client";

import { CheckIcon } from "lucide-react";
import Image from "next/image";
import { CategoryArt } from "@/components/awards/category-art";
import { carouselArrowClass } from "@/components/awards/theme";
import { GameCover } from "@/components/game-cover";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { CategoryDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  categories: CategoryDTO[];
  /** Ids com voto. */
  voted: ReadonlySet<number>;
  /** Ids pulados e sem voto. */
  skipped: ReadonlySet<number>;
  onSelect: (category: CategoryDTO) => void;
};

const tagClass =
  "inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] tracking-[0.08em] text-[#1b1b1b] uppercase";

export function CategoryCarousel({ categories, voted, skipped, onSelect }: Props) {
  return (
    <Carousel
      opts={{ align: "start" }}
      aria-label="Categorias"
      aria-roledescription="carrossel"
      className="w-full"
    >
      <CarouselContent className="-ml-3">
        {categories.map((category, position) => {
          // A imagem própria da categoria substitui o mosaico das capas.
          const covers = category.imageUrl ? [] : category.nominees.slice(0, 4);
          const isVoted = voted.has(category.id);
          const isSkipped = skipped.has(category.id);
          const imageClass = isSkipped ? "grayscale" : undefined;
          return (
            <CarouselItem
              key={category.id}
              aria-roledescription="item"
              className="basis-[78%] pl-3 sm:basis-1/3 lg:basis-1/4"
            >
              <button
                type="button"
                onClick={() => onSelect(category)}
                className={cn(
                  "group relative block aspect-[460/215] w-full cursor-pointer overflow-hidden rounded-sm border-2 border-white/15 bg-card transition-colors outline-none hover:border-primary focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset",
                  isVoted && "border-[3px] border-primary",
                  isSkipped && "border-[3px] border-dashed border-[#c9cdd2]",
                )}
              >
                {category.imageUrl ? (
                  <Image
                    src={category.imageUrl}
                    alt=""
                    fill
                    sizes="330px"
                    loading={position < 4 ? "eager" : "lazy"}
                    className={cn("object-cover", imageClass)}
                  />
                ) : (
                  // Sem capas ainda: a mesma arte da seção.
                  covers.length === 0 && (
                    <CategoryArt
                      id={category.id}
                      slug={category.slug}
                      className={cn("absolute inset-0 size-full", imageClass)}
                    />
                  )
                )}
                <span aria-hidden className="grid size-full auto-rows-fr grid-cols-2">
                  {covers.map((game, index) => (
                    <span
                      key={game.id}
                      className={cn(
                        "relative",
                        covers.length === 1 && "col-span-2",
                        covers.length === 3 && index === 2 && "col-span-2",
                      )}
                    >
                      <GameCover
                        src={game.imageUrl}
                        alt=""
                        coverStyle={game.coverStyle}
                        size="sm"
                        sizes="160px"
                        // Os primeiros itens aparecem logo na primeira tela.
                        loading={position < 4 ? "eager" : "lazy"}
                        className="absolute inset-0 size-full aspect-auto"
                        imgClassName={imageClass}
                      />
                    </span>
                  ))}
                </span>
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/65 p-2 text-center text-base leading-tight font-black text-white transition-colors group-hover:bg-black/45 group-hover:text-primary">
                  <span>{category.name}</span>
                  {/* O texto da etiqueta entra no nome acessível do botão. */}
                  {isVoted && (
                    <span className={cn(tagClass, "bg-primary text-primary-foreground")}>
                      <CheckIcon aria-hidden className="size-3" strokeWidth={4} />
                      Votado
                    </span>
                  )}
                  {isSkipped && <span className={cn(tagClass, "bg-[#c9cdd2]")}>Pulada</span>}
                </span>
                {/* A borda dourada já está em uso: o foco ganha um anel próprio, por cima. */}
                {isVoted && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 hidden ring-3 ring-white ring-inset group-focus-visible:block"
                  />
                )}
              </button>
            </CarouselItem>
          );
        })}
      </CarouselContent>
      <CarouselPrevious
        aria-label="Categorias anteriores"
        className={cn(carouselArrowClass, "left-1 max-sm:size-11")}
      />
      <CarouselNext
        aria-label="Próximas categorias"
        className={cn(carouselArrowClass, "right-1 max-sm:size-11")}
      />
    </Carousel>
  );
}
