"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CountdownModeField } from "@/components/admin/countdown-mode-field";
import { ResultsChoice, type ResultsOption } from "@/components/admin/results-choice";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ResultsMode } from "@/lib/results-schedule";
import type { CountdownMode } from "@/lib/schedule";
import type { ActionResult } from "@/lib/types";

/** Corpo dos diálogos que escolhem a publicação dos resultados e gravam. */
export function ResultsForm({
  title,
  description,
  fieldId,
  initialMode,
  initialAt,
  initialCountdownMode,
  options,
  submitLabel,
  pendingLabel,
  successMessage,
  save,
  onDone,
}: {
  title: string;
  description: string;
  fieldId: string;
  initialMode: ResultsMode;
  initialAt: string;
  /** Informado: "agendar" também pergunta onde mostrar a contagem. */
  initialCountdownMode?: CountdownMode;
  options?: ResultsOption[];
  /** Texto fixo ou conforme a opção marcada. */
  submitLabel: string | ((mode: ResultsMode) => string);
  pendingLabel: string;
  successMessage: string | ((mode: ResultsMode) => string);
  save: (
    mode: ResultsMode,
    at?: string,
    countdownMode?: CountdownMode,
  ) => Promise<ActionResult<null>>;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<ResultsMode>(initialMode);
  const [at, setAt] = useState(initialAt);
  const [countdownMode, setCountdownMode] = useState(initialCountdownMode);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result =
            mode === "schedule" ? await save(mode, at, countdownMode) : await save(mode);
          if (result.ok) {
            toast.success(
              typeof successMessage === "function" ? successMessage(mode) : successMessage,
            );
            onDone();
            return;
          }
          setError(result.message);
          toast.error(result.message);
          // Erro de data: foco no campo para corrigir.
          if (mode === "schedule") document.getElementById(fieldId)?.focus();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle className="pr-10 leading-snug">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <ResultsChoice
        legend="Publicação dos resultados"
        options={options}
        fieldId={fieldId}
        mode={mode}
        at={at}
        error={error}
        onModeChange={(value) => {
          setMode(value);
          setError(undefined);
        }}
        onAtChange={(value) => {
          setAt(value);
          setError(undefined);
        }}
      />
      {mode === "schedule" && countdownMode && (
        <CountdownModeField value={countdownMode} onChange={setCountdownMode} />
      )}
      {mode !== "schedule" && error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" size="xl" onClick={onDone} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" size="xl" disabled={pending}>
          {pending
            ? pendingLabel
            : typeof submitLabel === "function"
              ? submitLabel(mode)
              : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
