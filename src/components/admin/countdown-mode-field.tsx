import { FieldError } from "@/components/admin/field";
import type { CountdownMode } from "@/lib/schedule";
import { cn } from "@/lib/utils";

const modeOptions: { value: CountdownMode; label: string; hint: string }[] = [
  { value: "none", label: "Não mostrar", hint: "Só uma linha com a data." },
  { value: "banner", label: "Dentro do banner", hint: "Caixas grandes abaixo do selo." },
  { value: "box", label: "Dentro da caixa dourada", hint: "Mais discreta, no aviso." },
];

const modeCard =
  "flex min-h-11 flex-1 cursor-pointer flex-col gap-2 rounded-lg border bg-background p-3 has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** Desenho simplificado do topo da home para ver onde a contagem aparece. */
function ModePreview({ kind }: { kind: CountdownMode }) {
  const tile = (key: number) => (
    <span
      key={key}
      className={cn(
        "h-3 w-4 rounded-[1px] border",
        kind === "banner" ? "border-[#5a3d00] bg-[#fff1c7]" : "border-primary bg-black/40",
      )}
    />
  );
  return (
    <span
      aria-hidden
      className="flex h-28 w-full flex-col overflow-hidden rounded-md border bg-background"
    >
      <span className="flex h-16 shrink-0 flex-col items-center justify-center gap-1 bg-primary/80">
        <span className="h-1.5 w-16 rounded-full bg-foreground" />
        <span className="h-2 w-10 rounded-sm bg-primary-foreground/60" />
        {kind === "banner" && <span className="flex gap-0.5">{[0, 1, 2, 3].map(tile)}</span>}
        {kind === "none" && <span className="h-0.5 w-14 rounded-full bg-primary-foreground/70" />}
      </span>
      <span className="mx-3 mt-2 flex flex-col items-center gap-1 rounded border-2 border-primary/70 py-1.5">
        <span className="h-1 w-20 rounded-full bg-primary/70" />
        {kind === "box" && <span className="flex gap-0.5">{[0, 1, 2, 3].map(tile)}</span>}
      </span>
    </span>
  );
}

/** Onde a contagem regressiva aparece para os eleitores, com miniaturas. */
export function CountdownModeField({
  value,
  error,
  onChange,
}: {
  value: CountdownMode;
  error?: string;
  onChange: (value: CountdownMode) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-sm font-bold">Contagem regressiva para os eleitores</legend>
      <div className="flex gap-2.5 max-sm:flex-col">
        {modeOptions.map((option) => (
          <label key={option.value} className={modeCard}>
            <ModePreview kind={option.value} />
            <span className="flex items-start gap-2.5">
              <input
                type="radio"
                name="countdownMode"
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                className="mt-1 size-4 shrink-0 accent-primary"
              />
              <span>
                <span className={cn("block", value === option.value && "font-bold")}>
                  {option.label}
                </span>
                <span className="block text-xs text-muted-foreground max-sm:text-[0.8125rem]">
                  {option.hint}
                </span>
              </span>
            </span>
          </label>
        ))}
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}
