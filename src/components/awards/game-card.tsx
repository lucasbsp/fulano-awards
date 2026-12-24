import { CheckIcon, ExternalLinkIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { GameCover } from "@/components/game-cover";
import { Button } from "@/components/ui/button";
import { storeLinkText } from "@/lib/stores";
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
  const linkText = game.link ? storeLinkText(game.link.store, game.name) : null;

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-sm border-2 bg-[#1b1b1b] transition-transform hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none",
        voted ? "border-primary" : "border-black/60 hover:border-white/40",
      )}
    >
      <GameCover
        src={game.imageUrl}
        alt={`Capa de ${game.name}`}
        coverStyle={game.coverStyle}
      />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 flex-1 text-base font-bold break-words text-white">
            {game.name}
          </h3>
          {game.link && linkText && (
            // Área de toque de 44 px; as margens negativas mantêm a altura da linha.
            <a
              href={game.link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={linkText.title}
              aria-label={linkText.ariaLabel}
              className="group/steam -my-2.5 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-white/85 outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex size-[34px] items-center justify-center rounded-full border border-white/30 transition-colors group-hover/steam:border-white/60">
                <ExternalLinkIcon aria-hidden className="size-[18px]" />
              </span>
            </a>
          )}
        </div>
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
        </div>
      </div>
    </article>
  );
}
