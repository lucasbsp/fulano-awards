import Link from "next/link";
import { removeGameFromCategory } from "@/actions/admin/games";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { deletedVotesWarning, plural } from "@/components/admin/format";

export type Nominee = { id: number; name: string; voteCount: number };

/** Jogos indicados na categoria, na aba do diálogo de edição. */
export function CategoryNominees({
  categoryId,
  categoryName,
  games,
}: {
  categoryId: number;
  categoryName: string;
  games: Nominee[];
}) {
  if (games.length === 0) {
    return (
      <p>
        Nenhum jogo nesta categoria.{" "}
        <Link href="/admin/jogos" className="underline">
          Escolha as categorias na lista de jogos
        </Link>
        .
      </p>
    );
  }

  return (
    <ul className="divide-y">
      {games.map((game) => (
        <li key={game.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
          <div className="min-w-0">
            <p className="font-bold wrap-anywhere">{game.name}</p>
            <p className="text-muted-foreground">{plural(game.voteCount, "voto", "votos")}</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Link
              href={`/admin/jogos/${game.id}`}
              aria-label={`Editar jogo ${game.name}`}
              className="flex min-h-11 items-center px-2 font-bold text-primary hover:underline"
            >
              Editar jogo
            </Link>
            <ConfirmAction
              label="Remover"
              ariaLabel={`Remover ${game.name} de ${categoryName}`}
              title={`Remover ${game.name} desta categoria?`}
              description={deletedVotesWarning(game.voteCount)}
              size="xl"
              triggerClassName="bg-transparent px-2 dark:bg-transparent"
              action={removeGameFromCategory.bind(null, categoryId, game.id)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
