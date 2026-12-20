import { choiceCard } from "@/components/admin/results-choice";
import { Button } from "@/components/ui/button";
import type { ScheduleResolution } from "@/lib/results-schedule";
import type { ScheduleConflict } from "@/lib/types";

export const dialogFooterClass =
  "flex flex-col-reverse gap-2.5 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-end";

/** Segunda etapa do mesmo diálogo: o servidor não gravou nada e pede a decisão. */
export function ScheduleConflictStep({
  conflict,
  resolution,
  onResolutionChange,
  pending,
  onConfirm,
  onBack,
}: {
  conflict: ScheduleConflict;
  resolution: ScheduleResolution;
  onResolutionChange: (value: ScheduleResolution) => void;
  pending: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const options: { value: ScheduleResolution; label: string }[] = [
    {
      value: "close-at-results",
      label: `Encerrar a votação na data da publicação dos resultados (${conflict.resultsAt})`,
    },
    {
      value: "results-at-close",
      label: `Manter o encerramento em ${conflict.closesAt} e publicar os resultados junto`,
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {conflict.kind === "closing-missing" ? (
          <dl className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
            <div>
              <dt className="text-muted-foreground">Encerramento</dt>
              <dd className="font-bold">Junto com a publicação dos resultados</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Publicação dos resultados</dt>
              <dd className="font-bold">{conflict.resultsAt}</dd>
            </div>
          </dl>
        ) : (
          <fieldset role="radiogroup" className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2">
              Os resultados não podem sair antes de a votação encerrar. O que você prefere?
            </legend>
            {options.map((option) => (
              <label key={option.value} className={choiceCard}>
                <input
                  type="radio"
                  name="resolution-choice"
                  checked={resolution === option.value}
                  onChange={() => onResolutionChange(option.value)}
                  className="size-4 shrink-0 accent-primary"
                />
                {option.label}
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <div className={dialogFooterClass}>
        <Button type="button" variant="outline" size="xl" onClick={onBack} disabled={pending}>
          Voltar e editar
        </Button>
        <Button type="button" size="xl" className="font-black" onClick={onConfirm} disabled={pending}>
          {pending ? "Salvando..." : "Confirmar e salvar"}
        </Button>
      </div>
    </div>
  );
}
