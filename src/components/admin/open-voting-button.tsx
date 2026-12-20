"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setVotingStatus } from "@/actions/admin/editions";
import { Field } from "@/components/admin/field";
import { choiceCard, smallDialog } from "@/components/admin/results-choice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { reopenResultsWarning } from "@/lib/admin-results";
import type { VotingStatus } from "@/lib/types";

type Choice = "new-deadline" | "no-deadline";

/**
 * Reabre a votação encerrada (rascunho usa VotingDialog). Se o prazo anterior já passou, o servidor pede uma
 * escolha (`deadline_choice_required`) e este botão abre o diálogo. Se reabrir
 * remove uma publicação dos resultados pendente, o diálogo avisa antes.
 */
export function OpenVotingButton({
  edition,
  label,
  variant,
  className,
}: {
  edition: {
    id: number;
    votingStatus: VotingStatus;
    hideResults: boolean;
    resultsAt: string | null;
    resultsPublic: boolean;
    serverNow: string;
  };
  label: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<"warning" | "deadline" | null>(null);
  const editionId = edition.id;
  const warning = reopenResultsWarning(edition, new Date(edition.serverNow));

  function reopen() {
    startTransition(async () => {
      const result = await setVotingStatus(editionId, "open");
      if (result.ok) {
        setStep(null);
        return;
      }
      if (result.error === "deadline_choice_required") setStep("deadline");
      else toast.error(result.message);
    });
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="xl"
        className={className}
        disabled={pending}
        onClick={() => (warning ? setStep("warning") : reopen())}
      >
        {label}
      </Button>
      <Dialog open={step !== null} onOpenChange={(open) => !open && setStep(null)}>
        <DialogContent className={smallDialog}>
          {step === "warning" && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-10 leading-snug">Reabrir a votação?</DialogTitle>
                <DialogDescription>{warning}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="outline" size="xl" onClick={() => setStep(null)}>
                  Cancelar
                </Button>
                <Button type="button" size="xl" disabled={pending} onClick={reopen}>
                  {pending ? "Reabrindo..." : "Reabrir votação"}
                </Button>
              </DialogFooter>
            </>
          )}
          {/* Montado só com o diálogo aberto: cada abertura começa limpa. */}
          {step === "deadline" && (
            <DeadlineChoice
              editionId={editionId}
              reopening={edition.votingStatus === "closed"}
              warning={warning}
              onDone={() => setStep(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Prazo vencido ao abrir: novo prazo ou sem prazo (também usado por VotingDialog). */
export function DeadlineChoice({
  editionId,
  reopening,
  warning,
  onDone,
}: {
  editionId: number;
  /** Falso: rascunho que nunca abriu. */
  reopening: boolean;
  warning: string | null;
  onDone: () => void;
}) {
  const [choice, setChoice] = useState<Choice>("new-deadline");
  const [closesAt, setClosesAt] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const verb = reopening ? "Reabrir" : "Abrir";

  function confirm() {
    startTransition(async () => {
      const result = await setVotingStatus(
        editionId,
        "open",
        choice === "new-deadline" ? { reopen: "new-deadline", closesAt } : { reopen: "no-deadline" },
      );
      if (result.ok) {
        toast.success(reopening ? "Votação reaberta." : "Votação aberta.");
        onDone();
        return;
      }
      setError(result.message);
      toast.error(result.message);
      // Erro de data: foco no campo para corrigir.
      if (choice === "new-deadline") document.getElementById("reopen-closes-at")?.focus();
    });
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        confirm();
      }}
    >
      <DialogHeader>
        <DialogTitle>{verb} a votação</DialogTitle>
        <DialogDescription>
          O prazo desta votação já passou. Defina um novo prazo ou {reopening ? "reabra" : "abra"} sem prazo.
        </DialogDescription>
      </DialogHeader>
      {warning && <p className="rounded-lg border border-amber-500/60 p-3">{warning}</p>}

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Prazo da votação</legend>
        <label className={choiceCard}>
          <input
            type="radio"
            name="reopen"
            checked={choice === "new-deadline"}
            onChange={() => {
              setChoice("new-deadline");
              setError(undefined);
            }}
            className="size-4 accent-primary"
          />
          Definir um novo prazo
        </label>
        {choice === "new-deadline" && (
          <Field
            id="reopen-closes-at"
            label="Encerra em"
            error={error}
          >
            <Input
              id="reopen-closes-at"
              type="datetime-local"
              value={closesAt}
              onChange={(event) => {
                setClosesAt(event.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              className="h-11"
            />
          </Field>
        )}
        <label className={choiceCard}>
          <input
            type="radio"
            name="reopen"
            checked={choice === "no-deadline"}
            onChange={() => {
              setChoice("no-deadline");
              setError(undefined);
            }}
            className="size-4 accent-primary"
          />
          {verb} sem prazo
        </label>
        {choice === "no-deadline" && (
          <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem]">
            Fica aberta até você encerrar à mão.
          </p>
        )}
        {choice === "no-deadline" && error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </fieldset>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          size="xl"
          onClick={onDone}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button type="submit" size="xl" disabled={pending}>
          {pending ? (reopening ? "Reabrindo..." : "Abrindo...") : `${verb} votação`}
        </Button>
      </DialogFooter>
    </form>
  );
}
