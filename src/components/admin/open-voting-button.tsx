"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setVotingStatus } from "@/actions/admin/editions";
import { Field } from "@/components/admin/field";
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

type Choice = "new-deadline" | "no-deadline";

const choiceCard =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-background px-3.5 py-2 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/**
 * Abre ou reabre a votação. Se o prazo anterior já passou, o servidor pede uma
 * escolha (`deadline_choice_required`) e este botão abre o diálogo.
 */
export function OpenVotingButton({
  editionId,
  label,
  variant,
  className,
}: {
  editionId: number;
  label: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  function reopen() {
    startTransition(async () => {
      const result = await setVotingStatus(editionId, "open");
      if (result.ok) return;
      if (result.error === "deadline_choice_required") setOpen(true);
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
        onClick={reopen}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-t-4 border-t-primary text-left font-normal">
          {/* Montado só com o diálogo aberto: cada abertura começa limpa. */}
          <DeadlineChoice editionId={editionId} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function DeadlineChoice({ editionId, onDone }: { editionId: number; onDone: () => void }) {
  const [choice, setChoice] = useState<Choice>("new-deadline");
  const [closesAt, setClosesAt] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await setVotingStatus(
        editionId,
        "open",
        choice === "new-deadline" ? { reopen: "new-deadline", closesAt } : { reopen: "no-deadline" },
      );
      if (result.ok) {
        toast.success("Votação reaberta.");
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
        <DialogTitle>Reabrir a votação</DialogTitle>
        <DialogDescription>
          O prazo desta votação já passou. Defina um novo prazo ou reabra sem prazo.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Prazo da votação reaberta</legend>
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
          Reabrir sem prazo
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
          {pending ? "Reabrindo..." : "Reabrir votação"}
        </Button>
      </DialogFooter>
    </form>
  );
}
