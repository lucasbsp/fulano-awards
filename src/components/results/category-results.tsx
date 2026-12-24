import { GameCover } from "@/components/game-cover";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPercent } from "@/lib/csv";
import type { CategoryResultDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CategoryResults({ category }: { category: CategoryResultDTO }) {
  // Mais de um jogo com o maior número de votos: ninguém é "Vencedor", todos empatam.
  const isTie = category.rows.filter((row) => row.isWinner).length > 1;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{category.name}</h2>
        </CardTitle>
        <CardDescription>
          {category.totalVotes === 0
            ? "Nenhum voto nesta categoria."
            : `${category.totalVotes} ${category.totalVotes === 1 ? "voto" : "votos"}`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-3">
          {category.rows.map((row) => (
            <li key={row.gameId} className="flex items-center gap-3">
              <GameCover
                src={row.imageUrl}
                alt=""
                coverStyle={row.coverStyle}
                size="sm"
                className="w-[92px] rounded-md"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <p className={cn("flex items-center gap-2", row.isWinner && "font-semibold")}>
                    {row.name}
                    {row.isWinner &&
                      (isTie ? (
                        <Badge variant="outline" className="border-primary/40 bg-primary/20 text-foreground">
                          Empate
                        </Badge>
                      ) : (
                        <Badge>Vencedor</Badge>
                      ))}
                  </p>
                  <p className="text-muted-foreground tabular-nums">
                    {row.votes} {row.votes === 1 ? "voto" : "votos"} ·{" "}
                    {formatPercent(row.percent)}%
                  </p>
                </div>
                <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full", row.isWinner ? "bg-primary" : "bg-muted-foreground/50")}
                    style={{ width: `${row.percent}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
