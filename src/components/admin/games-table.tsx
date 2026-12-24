"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { GameCover } from "@/components/game-cover";
import Link from "next/link";
import { useState } from "react";
import { deleteGame } from "@/actions/admin/games";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { deletedVotesWarning, plural } from "@/components/admin/format";
import { GameCategoriesSelect } from "@/components/admin/game-categories-select";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GameListItem } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { filterGames, type GameCategoryFilter } from "@/lib/search";

type Props = {
  games: GameListItem[];
  /** Categorias da edição ativa. */
  options: { id: number; name: string }[];
};

/** Lista de jogos com busca por nome e filtro por categoria, tudo no navegador. */
export function GamesTable({ games, options }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<GameCategoryFilter>("all");
  // A categoria escolhida pode ter sido excluída.
  const filter =
    typeof selected === "number" &&
    !options.some((option) => option.id === selected)
      ? "all"
      : selected;

  if (games.length === 0) return <p>Nenhum jogo cadastrado.</p>;

  const visible = filterGames(games, query, filter);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          aria-label="Buscar jogo"
          placeholder="Buscar jogo..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-11 flex-[1_1_15rem]"
        />
        <select
          aria-label="Filtrar por categoria"
          value={filter}
          onChange={(event) => {
            const { value } = event.target;
            setSelected(
              value === "all" || value === "none" ? value : Number(value),
            );
          }}
          className="h-11 max-w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30 [&>option]:bg-popover [&>option]:text-popover-foreground"
        >
          <option value="all">Todas as categorias</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
          <option value="none">Sem categoria nesta edição</option>
        </select>
        <p role="status" className="text-[0.8125rem] text-muted-foreground">
          {visible.length} de {plural(games.length, "jogo", "jogos")}
        </p>
      </div>

      {visible.length === 0 ? (
        <p>Nenhum jogo encontrado.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-card px-5 py-1">
          <table className="w-full min-w-160 text-left max-sm:block max-sm:min-w-0">
            <thead className="text-[0.8125rem] text-muted-foreground max-sm:hidden">
              <tr>
                <th scope="col" className="py-3 font-semibold">
                  Jogo
                </th>
                <th scope="col" className="font-semibold">
                  Categorias
                </th>
                <th scope="col" className="font-semibold">
                  Votos
                </th>
                <th scope="col" className="text-right font-semibold">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {visible.map((game) => (
                <tr key={game.id} className="border-t max-sm:block max-sm:py-3">
                  <th
                    scope="row"
                    className="py-2.5 pr-3 max-sm:block max-sm:py-0 max-sm:pr-0"
                  >
                    <div className="flex items-center gap-3">
                      <GameCover
                        src={game.imageUrl}
                        alt=""
                        coverStyle={game.coverStyle}
                        size="sm"
                        className="h-10 w-21.5 shrink-0 rounded-md"
                      />
                      <div className="max-sm:flex max-sm:h-10 max-sm:min-w-0 max-sm:flex-col max-sm:justify-center">
                        <span className="font-bold max-sm:text-[0.9375rem] max-sm:leading-5">
                          {game.name}
                        </span>
                        <span className="text-[0.8125rem] leading-4 font-normal text-muted-foreground sm:hidden">
                          {plural(game.voteCount, "voto", "votos")}
                        </span>
                      </div>
                    </div>
                  </th>
                  <td className="pr-3 max-sm:mt-3 max-sm:block max-sm:pr-0">
                    <GameCategoriesSelect
                      gameId={game.id}
                      gameName={game.name}
                      options={options}
                      categories={game.categories}
                    />
                  </td>
                  <td className="pr-3 font-bold text-primary max-sm:hidden">
                    {game.voteCount}
                  </td>
                  <td className="max-sm:mt-3 max-sm:block">
                    <div className="flex justify-end max-sm:gap-2">
                      <Link
                        href={`/admin/jogos/${game.id}`}
                        aria-label={`Editar ${game.name}`}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "icon-xl" }),
                          "max-sm:min-h-11 max-sm:w-auto max-sm:flex-1 max-sm:gap-2 max-sm:rounded-md max-sm:border max-sm:border-border",
                        )}
                      >
                        <PencilIcon aria-hidden />
                        <span className="font-bold sm:hidden">Editar</span>
                      </Link>
                      <ConfirmAction
                        label="Excluir"
                        ariaLabel={`Excluir ${game.name}`}
                        title={`Excluir ${game.name}?`}
                        description={deletedVotesWarning(game.voteCount)}
                        size="icon-xl"
                        triggerClassName="bg-transparent max-sm:rounded-md max-sm:border max-sm:border-destructive/40 max-sm:min-h-11 max-sm:w-auto max-sm:flex-1 max-sm:gap-2 dark:bg-transparent"
                        triggerContent={
                          <>
                            <Trash2Icon aria-hidden />
                            <span className="sm:hidden">Excluir</span>
                          </>
                        }
                        action={deleteGame.bind(null, game.id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
