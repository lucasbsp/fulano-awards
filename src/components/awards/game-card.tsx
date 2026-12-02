import { CheckIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { NomineeDTO, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  game: NomineeDTO;
  categoryName: string;
  status: VotingStatus;
  voted: boolean;
  /** Há um voto sendo gravado. */
  busy: boolean;
  onVote: () => void;
  onRemoveVote: () => void;
};

export function GameCard({
  game,
  categoryName,
  status,
  voted,
  busy,
  onVote,
  onRemoveVote,
}: Props) {
  const label = voted
    ? "Seu voto"
    : status === "open"
      ? "Votar"
      : "Votação encerrada";
  const removable = voted && status === "open";
  // Logo após votar, o ponteiro e o foco continuam no botão: o aviso de remoção
  // só vale depois que um deles sair.
  const [justVoted, setJustVoted] = useState(false);
  const release = () => setJustVoted(false);

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-sm border-2 bg-[#1b1b1b] transition-transform hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none",
        voted ? "border-primary" : "border-black/60 hover:border-white/40",
      )}
    >
      <Image
        src={game.imageUrl}
        alt={`Capa de ${game.name}`}
        width={460}
        height={215}
        className="aspect-[460/215] w-full bg-muted object-cover"
      />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="text-base font-bold break-words text-white">
          {game.name}
        </h3>
        {game.description && (
          <p className="text-sm text-muted-foreground">{game.description}</p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-1">
          <Button
            onClick={() => {
              if (voted) {
                onRemoveVote();
              } else {
                setJustVoted(true);
                onVote();
              }
            }}
            onPointerLeave={release}
            onBlur={release}
            data-armed={removable && !justVoted ? "" : undefined}
            disabled={busy || status !== "open"}
            // Enquanto grava, o foco do teclado continua no botão.
            focusableWhenDisabled={busy}
            aria-pressed={voted}
            aria-label={`${label}: ${game.name}, em ${categoryName}${removable ? ". Ativar para remover voto." : ""}`}
            className={cn(
              "awards-button h-10 w-full max-sm:h-11",
              voted &&
                "awards-button-voted disabled:opacity-100 data-disabled:opacity-100",
              removable && "awards-button-removable",
            )}
          >
            {removable ? (
              // Os dois textos ocupam a mesma célula: a troca não muda o tamanho.
              <span className="grid">
                <span className="awards-vote-current col-start-1 row-start-1 flex items-center justify-center gap-1.5">
                  <CheckIcon aria-hidden />
                  {label}
                </span>
                <span
                  aria-hidden
                  className="awards-vote-remove invisible col-start-1 row-start-1 flex items-center justify-center gap-1.5"
                >
                  <XIcon aria-hidden />
                  Remover voto
                </span>
              </span>
            ) : (
              <>
                {voted && <CheckIcon aria-hidden />}
                {label}
              </>
            )}
          </Button>
          {game.steamUrl && (
            <a
              href={game.steamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-sm py-1 text-sm max-sm:min-h-11 max-sm:px-3 text-muted-foreground underline-offset-4 hover:text-white hover:underline"
            >
              Ver na Steam
              <ExternalLinkIcon aria-hidden className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
