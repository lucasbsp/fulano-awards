import { GameCover } from "@/components/game-cover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LiveResults } from "@/lib/live-reveal";
import { cn } from "@/lib/utils";

/** O que o público vê durante a cerimônia: só os vencedores já revelados. */
export function LiveCeremony({ live }: { live: LiveResults }) {
  const { categories, total } = live;
  const revealed = categories.length;
  const remaining = total - revealed;

  return (
    <>
      <div role="status" className="rounded-lg border-2 border-primary px-3.5 py-3 text-center">
        <p className="font-black tracking-wide text-primary uppercase">
          <span aria-hidden>● </span>Cerimônia ao vivo
        </p>
        <p className="mt-1 text-sm">
          {revealed === 0
            ? "Os vencedores aparecem aqui conforme forem revelados."
            : `${revealed} de ${total} ${total === 1 ? "categoria revelada" : "categorias reveladas"}`}
        </p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">A página se atualiza sozinha.</p>
      </div>

      {revealed === 0 && (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-muted-foreground">
          Nenhuma categoria revelada ainda.
        </p>
      )}
      {categories.map((category, index) => (
        <Card key={category.categoryId} className={cn(index === 0 && "ring-2 ring-primary")}>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              <h2>{category.name}</h2>
            </CardTitle>
            {index === 0 && (
              <span className="rounded bg-primary px-2 py-0.5 text-xs font-black text-primary-foreground">
                Acabou de sair
              </span>
            )}
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2.5">
              {category.winners.map((winner) => (
                <li key={winner.gameId} className="flex items-center gap-3">
                  <GameCover
                    src={winner.imageUrl}
                    alt=""
                    coverStyle={winner.coverStyle}
                    size="sm"
                    className="w-28 shrink-0 rounded-md"
                  />
                  <div className="min-w-0">
                    <p className="text-lg leading-tight font-black wrap-anywhere">{winner.name}</p>
                    <p className="mt-1 text-xs font-bold tracking-wider text-primary uppercase">
                      {category.winners.length > 1 ? "Empate" : "Vencedor"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
      {revealed > 0 && remaining > 0 && (
        <p className="text-center text-sm text-muted-foreground">
          {remaining === 1 ? "Falta 1 categoria." : `Faltam ${remaining} categorias.`}
        </p>
      )}
    </>
  );
}
