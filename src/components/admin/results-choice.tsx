import { Field } from "@/components/admin/field";
import { Input } from "@/components/ui/input";
import type { ResultsMode } from "@/lib/results-schedule";

export const choiceCard =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-background px-3.5 py-2 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** Diálogos curtos do painel: rolam por dentro em telas baixas. */
export const smallDialog =
  "max-h-[90dvh] overflow-x-hidden overflow-y-auto border-t-4 border-t-primary text-left font-normal sm:max-w-md";

export type ResultsOption = { value: ResultsMode; label: string; hint?: string };

export const resultsOptions: ResultsOption[] = [
  { value: "publish", label: "Publicar resultados agora" },
  { value: "schedule", label: "Agendar a publicação dos resultados" },
  {
    value: "hidden",
    label: "Manter os resultados ocultos",
    hint: "Você publica os resultados quando quiser",
  },
];

/** As três opções de publicação dos resultados; "agendar" mostra o campo de data. */
export function ResultsChoice({
  legend,
  legendClassName = "sr-only",
  options = resultsOptions,
  fieldId,
  mode,
  at,
  error,
  onModeChange,
  onAtChange,
}: {
  legend: string;
  legendClassName?: string;
  options?: ResultsOption[];
  /** `id` do campo de data. */
  fieldId: string;
  mode: ResultsMode;
  at: string;
  error?: string;
  onModeChange: (mode: ResultsMode) => void;
  onAtChange: (at: string) => void;
}) {
  return (
    <fieldset role="radiogroup" className="flex min-w-0 flex-col gap-2">
      <legend className={legendClassName}>{legend}</legend>
      {options.map((option) => (
        <div key={option.value} className="flex flex-col gap-2">
          <label className={choiceCard}>
            <input
              type="radio"
              name="resultsMode"
              value={option.value}
              checked={mode === option.value}
              onChange={() => onModeChange(option.value)}
              className="size-4 shrink-0 accent-primary"
            />
            <span>
              {option.label}
              {option.hint && (
                <span className="block text-xs font-normal text-muted-foreground max-sm:text-[0.8125rem]">
                  {option.hint}
                </span>
              )}
            </span>
          </label>
          {option.value === "schedule" && mode === "schedule" && (
            <Field id={fieldId} label="Publicar resultados em" error={error}>
              <Input
                id={fieldId}
                name="resultsAt"
                type="datetime-local"
                value={at}
                onChange={(event) => onAtChange(event.target.value)}
                aria-invalid={error ? true : undefined}
                className="h-11 min-w-0"
              />
            </Field>
          )}
        </div>
      ))}
    </fieldset>
  );
}
