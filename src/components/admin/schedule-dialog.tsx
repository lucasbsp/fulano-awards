"use client";

import { CalendarClockIcon, XIcon } from "lucide-react";
import { startTransition, useActionState, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { saveEditionSchedule } from "@/actions/admin/editions";
import { Field, FieldError } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CountdownMode } from "@/lib/schedule";
import { toBrasiliaLocal } from "@/lib/schedule";
import type { FormState, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type ScheduleValues = {
  id: number;
  name: string;
  /** Status efetivo. */
  votingStatus: VotingStatus;
  opensAt: string | null;
  closesAt: string | null;
  countdownMode: CountdownMode;
};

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

const toLocal = (iso: string | null) => (iso ? toBrasiliaLocal(new Date(iso)) : "");

export function ScheduleDialog({
  edition,
  triggerClassName,
  triggerVariant = "ghost",
}: {
  edition: ScheduleValues;
  triggerClassName?: string;
  triggerVariant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const [open, setOpen] = useState(false);
  // O Next preserva o estado entre navegações: não voltar com o diálogo aberto.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={triggerVariant}
            size="xl"
            className={triggerClassName}
            aria-label={`Agendar ${edition.name}`}
          />
        }
      >
        <CalendarClockIcon aria-hidden />
        Agendar
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden border-t-4 border-t-primary p-0 text-left font-normal sm:max-w-150"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b py-3 pr-3 pl-6">
          <DialogTitle className="text-lg font-bold wrap-anywhere">
            Agendar {edition.name}
          </DialogTitle>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-xl" />}>
            <XIcon aria-hidden />
            <span className="sr-only">Fechar</span>
          </DialogClose>
        </DialogHeader>
        {/* Montado só com o diálogo aberto: cada abertura começa limpa. */}
        <ScheduleForm edition={edition} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ScheduleForm({ edition, onDone }: { edition: ScheduleValues; onDone: () => void }) {
  const { id, votingStatus } = edition;
  const [opensAt, setOpensAt] = useState(toLocal(edition.opensAt));
  const [closesAt, setClosesAt] = useState(toLocal(edition.closesAt));
  const [mode, setMode] = useState<CountdownMode>(edition.countdownMode);

  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveEditionSchedule(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Salvo.");
        onDone();
      } else {
        // O campo vermelho pode estar fora da tela: o aviso diz o que corrigir.
        const messages = Object.values(result.fieldErrors ?? {});
        const text = result.message ?? messages[0];
        if (text) toast.error(text);
      }
      return result;
    },
    {},
  );

  // Depois de um envio com erro, leva até o primeiro campo vermelho.
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.fieldErrors) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  // Erro de um campo some assim que a pessoa mexe nele (até o próximo envio).
  const [cleared, setCleared] = useState<{ state: FormState; keys: string[] }>({
    state,
    keys: [],
  });
  const hidden = cleared.state === state ? cleared.keys : [];
  const errors = Object.fromEntries(
    Object.entries(state.fieldErrors ?? {}).filter(([key]) => !hidden.includes(key)),
  );
  function clear(...keys: string[]) {
    setCleared({ state, keys: [...hidden, ...keys] });
  }

  const opensId = `schedule-${id}-opens`;
  const closesId = `schedule-${id}-closes`;
  // Fechar muda a validade do outro campo (a ordem entre as duas datas).
  const keysOf: Record<string, string[]> = {
    [opensId]: ["opensAt", "closesAt"],
    [closesId]: ["closesAt"],
  };

  return (
    <form
      ref={formRef}
      className="flex min-h-0 flex-1 flex-col"
      // Quem valida é o servidor, com a mensagem junto do campo.
      noValidate
      onInput={(event) => {
        const keys = keysOf[(event.target as HTMLElement).id];
        if (keys) clear(...keys);
        if ((event.target as HTMLElement).getAttribute("name") === "countdownMode") {
          clear("countdownMode");
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(() => formAction(new FormData(event.currentTarget)));
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
        <p className="text-sm text-muted-foreground">
          A votação abre e encerra sozinha no horário combinado, sem você precisar estar no
          painel.
        </p>

        {votingStatus === "draft" ? (
          <DateField
            id={opensId}
            name="opensAt"
            label="Abre automaticamente em"
            hint="Deixe vazio para abrir só quando você clicar em Abrir votação."
            clearLabel="Limpar data de abertura"
            value={opensAt}
            error={errors.opensAt}
            onChange={setOpensAt}
            onClear={() => {
              setOpensAt("");
              clear("opensAt", "closesAt");
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            A abertura automática só vale para votação em rascunho.
          </p>
        )}

        {votingStatus !== "closed" ? (
          <DateField
            id={closesId}
            name="closesAt"
            label="Encerra automaticamente em"
            hint="Deixe vazio para encerrar só quando você clicar em Encerrar votação."
            clearLabel="Limpar data de encerramento"
            value={closesAt}
            error={errors.closesAt}
            onChange={setClosesAt}
            onClear={() => {
              setClosesAt("");
              clear("closesAt");
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            A votação já está encerrada. Para definir um novo prazo, reabra a votação.
          </p>
        )}

        <fieldset className="flex flex-col gap-2">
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
                    checked={mode === option.value}
                    onChange={() => setMode(option.value)}
                    className="mt-1 size-4 shrink-0 accent-primary"
                  />
                  <span>
                    <span className={cn("block", mode === option.value && "font-bold")}>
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
          <FieldError message={errors.countdownMode} />
        </fieldset>
        <FieldError message={state.ok ? undefined : state.message} />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2.5 border-t px-6 py-4">
        <DialogClose render={<Button type="button" variant="outline" size="xl" />}>
          Cancelar
        </DialogClose>
        <Button type="submit" size="xl" className="px-7 font-black" disabled={pending}>
          {pending ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

/** Campo de data e hora com botão para limpar (alvos de 44 px). */
function DateField({
  id,
  name,
  label,
  hint,
  clearLabel,
  value,
  error,
  onChange,
  onClear,
}: {
  id: string;
  name: string;
  label: string;
  hint: string;
  clearLabel: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="flex gap-2">
        <Input
          id={id}
          name={name}
          type="datetime-local"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          className="h-11 min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="xl"
          aria-label={clearLabel}
          disabled={value === ""}
          onClick={() => {
            onClear();
            // O botão se desativa: o foco volta para o campo.
            document.getElementById(id)?.focus();
          }}
        >
          Limpar
        </Button>
      </div>
    </Field>
  );
}
