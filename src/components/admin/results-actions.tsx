"use client";

import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { saveResultsPublication } from "@/actions/admin/editions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { resultsOptions, smallDialog } from "@/components/admin/results-choice";
import { ResultsForm } from "@/components/admin/results-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { resultsState, shortDate } from "@/lib/admin-results";
import type { ResultsMode } from "@/lib/results-schedule";
import { type CountdownMode, toBrasiliaLocal } from "@/lib/schedule";
import { cn } from "@/lib/utils";

type Edition = {
  id: number;
  name: string;
  countdownMode: CountdownMode;
  resultsPublic: boolean;
  resultsAt: string | null;
  serverNow: string;
};

const buttonClass =
  "max-sm:h-auto max-sm:min-h-11 max-sm:w-full max-sm:py-2 max-sm:whitespace-normal";

const options = resultsOptions.map((option) =>
  option.value === "publish"
    ? { ...option, hint: "Os resultados ficarão visíveis para todo mundo" }
    : option,
);

const submitLabels: Record<ResultsMode, string> = {
  publish: "Publicar resultados agora",
  schedule: "Agendar publicação dos resultados",
  hidden: "Manter resultados ocultos",
};

const successMessages: Record<ResultsMode, string> = {
  publish: "Resultados publicados.",
  schedule: "Publicação dos resultados agendada.",
  hidden: "Resultados mantidos ocultos.",
};

/**
 * Publicação dos resultados de uma edição encerrada. Com a revelação ao vivo em
 * andamento (`live`), dá para publicar tudo ou ocultar o que já saiu.
 */
export function ResultsActions({ edition, live = false }: { edition: Edition; live?: boolean }) {
  if (resultsState(edition) === "public") return <HideResults key="hide" edition={edition} />;

  return (
    <>
      <PublicationDialog key="publication" edition={edition} />
      {live && <HideResults key="hide" edition={edition} />}
    </>
  );
}

function HideResults({ edition }: { edition: Edition }) {
  return (
    <ConfirmAction
      label="Ocultar resultados"
      ariaLabel={`Ocultar resultados de ${edition.name}`}
      title="Ocultar os resultados?"
      description="O público deixa de ver os resultados até você publicar os resultados de novo."
      variant="outline"
      size="xl"
      triggerClassName={buttonClass}
      action={async () => {
        const result = await saveResultsPublication(edition.id, "hidden");
        if (result.ok) toast.success("Resultados ocultos.");
        return result;
      }}
    />
  );
}

function PublicationDialog({ edition }: { edition: Edition }) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  const scheduled = edition.resultsAt;
  const now = new Date(edition.serverNow);
  const label = scheduled ? "Alterar a publicação dos resultados" : "Publicar resultados";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={scheduled ? "outline" : "default"}
            size="xl"
            className={buttonClass}
            aria-label={`${label} de ${edition.name}`}
          />
        }
      >
        {label}
      </DialogTrigger>
      {/* Mais largo que os outros: cabem as três miniaturas da contagem. */}
      <DialogContent className={cn(smallDialog, "sm:max-w-150")}>
        <ResultsForm
          title="Resultados da edição"
          description={
            scheduled
              ? `Hoje: resultados agendados para ${shortDate(scheduled, now)}.`
              : "Hoje: resultados ocultos."
          }
          fieldId={`results-${edition.id}-at`}
          // Com data marcada, "publicar agora" nunca vem marcado.
          initialMode={scheduled ? "schedule" : "publish"}
          initialAt={scheduled ? toBrasiliaLocal(new Date(scheduled)) : ""}
          initialCountdownMode={edition.countdownMode}
          options={options}
          submitLabel={(mode) => submitLabels[mode]}
          pendingLabel="Salvando..."
          successMessage={(mode) => successMessages[mode]}
          save={(mode, at, countdownMode) =>
            saveResultsPublication(edition.id, mode, at, countdownMode)
          }
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
