"use client";

import { XIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveEditionSchedule, setVotingStatus } from "@/actions/admin/editions";
import { CountdownModeField } from "@/components/admin/countdown-mode-field";
import { Field, FieldError } from "@/components/admin/field";
import { DeadlineChoice } from "@/components/admin/open-voting-button";
import {
  choiceCard,
  ResultsChoice,
  resultsOptions,
  smallDialog,
} from "@/components/admin/results-choice";
import {
  dialogFooterClass,
  ScheduleConflictStep,
} from "@/components/admin/schedule-conflict-step";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { preselectedResultsMode, shortDate } from "@/lib/admin-results";
import type { ResultsMode, ScheduleResolution } from "@/lib/results-schedule";
import { type CountdownMode, toBrasiliaLocal } from "@/lib/schedule";
import type { ScheduleConflict, VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type VotingValues = {
  id: number;
  name: string;
  isActive: boolean;
  /** Status efetivo. */
  votingStatus: VotingStatus;
  opensAt: string | null;
  closesAt: string | null;
  countdownMode: CountdownMode;
  hideResults: boolean;
  resultsAt: string | null;
  serverNow: string;
};

type When = "now" | "schedule" | "remove";

const toLocal = (iso: string | null) => (iso ? toBrasiliaLocal(new Date(iso)) : "");

/**
 * "Abrir votação" (rascunho) ou "Encerrar votação" (aberta): na hora ou agendado.
 * Com `change`, o gatilho é o "Alterar" ao lado do resumo do agendamento.
 * Edição encerrada usa OpenVotingButton e a publicação dos resultados.
 */
export function VotingDialog({
  edition,
  change = false,
  className,
}: {
  edition: VotingValues;
  change?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [deadline, setDeadline] = useState(false);
  // O Next preserva o estado entre navegações: não voltar com o diálogo aberto.
  useLayoutEffect(() => () => setOpen(false), []);
  const label = edition.votingStatus === "open" ? "Encerrar votação" : "Abrir votação";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDeadline(false);
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={change ? "link" : "default"}
            size="xl"
            className={cn(change && "px-2", className)}
            aria-label={
              change ? `Alterar o agendamento de ${edition.name}` : `${label} de ${edition.name}`
            }
          />
        }
      >
        {change ? "Alterar" : label}
      </DialogTrigger>
      <DialogContent
        showCloseButton={deadline}
        className={
          deadline
            ? smallDialog
            : "flex max-h-[90dvh] flex-col gap-0 overflow-hidden border-t-4 border-t-primary p-0 text-left font-normal sm:max-w-150"
        }
      >
        {/* Montado só com o diálogo aberto: cada abertura começa limpa. */}
        {deadline ? (
          <DeadlineChoice
            editionId={edition.id}
            reopening={false}
            warning={null}
            onDone={() => setOpen(false)}
          />
        ) : (
          <VotingForm
            edition={edition}
            change={change}
            onDeadlineRequired={() => setDeadline(true)}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function VotingForm({
  edition,
  change,
  onDeadlineRequired,
  onDone,
}: {
  edition: VotingValues;
  change: boolean;
  onDeadlineRequired: () => void;
  onDone: () => void;
}) {
  const { id } = edition;
  const closing = edition.votingStatus === "open";
  const now = new Date(edition.serverNow);
  /** Data já agendada para a ação deste diálogo. */
  const scheduledAt = closing ? edition.closesAt : edition.opensAt;

  // Com agendamento, nunca vem marcada a ação imediata.
  const [when, setWhen] = useState<When>(change || scheduledAt ? "schedule" : "now");
  const [opensAt, setOpensAt] = useState(toLocal(edition.opensAt));
  const [closesAt, setClosesAt] = useState(toLocal(edition.closesAt));
  const [resultsMode, setResultsMode] = useState<ResultsMode>(() =>
    // Data já vencida num rascunho continua visível, para a pessoa corrigir.
    !closing && edition.hideResults && edition.resultsAt
      ? "schedule"
      : preselectedResultsMode(edition, now),
  );
  const [resultsAt, setResultsAt] = useState(toLocal(edition.resultsAt));
  const [countdownMode, setCountdownMode] = useState(edition.countdownMode);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [conflict, setConflict] = useState<ScheduleConflict>();
  const [resolution, setResolution] = useState<ScheduleResolution>("close-at-results");
  const [pending, startTransition] = useTransition();

  const opensId = `voting-${id}-opens`;
  const closesId = `voting-${id}-closes`;
  const resultsId = `voting-${id}-results`;

  // Depois de um envio com erro, leva até o primeiro campo vermelho.
  const formRef = useRef<HTMLFormElement>(null);
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (failures === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failures]);

  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (conflict) titleRef.current?.focus();
  }, [conflict]);

  function fail(next: Record<string, string>) {
    setErrors(next);
    setFailures((value) => value + 1);
    // O campo vermelho pode estar fora da tela: o aviso diz o que corrigir.
    toast.error(Object.values(next)[0]);
  }

  function clear(key: string) {
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([name]) => name !== "form" && name !== key),
      ),
    );
  }

  async function runNow() {
    if (!closing) {
      const result = await setVotingStatus(id, "open");
      if (result.ok) {
        toast.success("Votação aberta.");
        onDone();
      } else if (result.error === "deadline_choice_required") onDeadlineRequired();
      else fail({ form: result.message });
      return;
    }
    const result = await setVotingStatus(id, "closed", {
      results: { mode: resultsMode, at: resultsAt },
      countdownMode,
    });
    if (result.ok) {
      toast.success("Votação encerrada.");
      onDone();
      return;
    }
    fail({ [resultsMode === "schedule" ? "resultsAt" : "form"]: result.message });
  }

  async function runSchedule(chosen: string) {
    const data = new FormData();
    const fields = {
      id: String(id),
      intent: when === "remove" ? "remove" : closing ? "schedule-close" : "schedule-open",
      opensAt: closing ? "" : opensAt,
      closesAt,
      countdownMode,
      resultsMode,
      resultsAt: resultsMode === "schedule" ? resultsAt : "",
      resolution: chosen,
    };
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    const result = await saveEditionSchedule({}, data);
    if (result.ok) {
      toast.success(result.message ?? "Salvo.");
      onDone();
      return;
    }
    setConflict(result.conflict);
    if (result.conflict) return;
    const next = { ...result.fieldErrors };
    if (result.message) next.form = result.message;
    fail(next);
  }

  function confirmConflict(kind: ScheduleConflict["kind"]) {
    startTransition(() =>
      runSchedule(kind === "closing-missing" ? "close-with-results" : resolution),
    );
  }

  const heading = !conflict
    ? closing
      ? "Encerrar a votação"
      : "Abrir a votação"
    : conflict.kind === "closing-missing"
      ? "Encerrar a votação junto com a publicação dos resultados?"
      : "A publicação dos resultados está antes do encerramento";

  const whenOptions: { value: When; label: string }[] = [
    { value: "now", label: closing ? "Encerrar agora" : "Abrir agora" },
    { value: "schedule", label: closing ? "Agendar o encerramento" : "Agendar a abertura" },
  ];
  if (scheduledAt) whenOptions.push({ value: "remove", label: "Remover o agendamento" });

  const showResults = closing ? when !== "remove" : when === "schedule";
  const hasDate =
    (resultsMode === "schedule" && resultsAt !== "") ||
    (when === "schedule" && (closesAt !== "" || (!closing && opensAt !== "")));
  const publishLabel =
    when === "now" ? "Publicar resultados agora" : "Publicar resultados ao encerrar";
  const options = resultsOptions.map((option) =>
    option.value === "publish" ? { ...option, label: publishLabel } : option,
  );

  // "Abrir agora" mantém o que já estava configurado (prazo vencido: o servidor pergunta).
  const expired = edition.closesAt !== null && Date.parse(edition.closesAt) <= now.getTime();
  const kept: string[] = [];
  if (!closing && !expired) {
    if (edition.closesAt) kept.push(`encerramento em ${shortDate(edition.closesAt, now)}`);
    if (edition.hideResults) {
      if (!edition.resultsAt) kept.push("resultados ocultos");
      else if (Date.parse(edition.resultsAt) > now.getTime()) {
        kept.push(`resultados em ${shortDate(edition.resultsAt, now)}`);
      }
    }
  }

  const removal = [
    closing
      ? "A votação continua aberta até você encerrar."
      : "A votação continua em rascunho, sem abertura automática.",
    !closing && edition.closesAt && "O encerramento agendado também é removido.",
    edition.resultsAt &&
      "A data da publicação dos resultados também é removida: eles ficam ocultos até você publicar.",
  ]
    .filter(Boolean)
    .join(" ");

  const submitLabel =
    when === "schedule"
      ? "Salvar agendamento"
      : when === "remove"
        ? "Remover agendamento"
        : closing
          ? "Encerrar agora"
          : "Abrir agora";

  return (
    <>
      <DialogHeader className="flex-row items-center justify-between gap-3 border-b py-3 pr-3 pl-6">
        <div className="min-w-0">
          {conflict && (
            <p className="mb-1 text-xs font-bold tracking-wide text-amber-400 uppercase">
              Confirme antes de salvar
            </p>
          )}
          <DialogTitle
            ref={titleRef}
            tabIndex={-1}
            className="text-lg leading-snug font-bold wrap-anywhere outline-none"
          >
            {heading}
          </DialogTitle>
          <DialogDescription className="wrap-anywhere">{edition.name}</DialogDescription>
        </div>
        <DialogClose render={<Button type="button" variant="ghost" size="icon-xl" />}>
          <XIcon aria-hidden />
          <span className="sr-only">Fechar</span>
        </DialogClose>
      </DialogHeader>
      {conflict && (
        <ScheduleConflictStep
          conflict={conflict}
          resolution={resolution}
          onResolutionChange={setResolution}
          pending={pending}
          onConfirm={() => confirmConflict(conflict.kind)}
          onBack={() => {
            setConflict(undefined);
            // O formulário volta a aparecer antes de receber o foco.
            setTimeout(() => document.getElementById(resultsId)?.focus(), 0);
          }}
        />
      )}
      {/* Escondido (não desmontado) no aviso: o que foi digitado continua lá. */}
      <form
        ref={formRef}
        className={cn("flex min-h-0 flex-1 flex-col", conflict && "hidden")}
        // Quem valida é o servidor, com a mensagem junto do campo.
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setErrors({});
          startTransition(() => (when === "now" ? runNow() : runSchedule("")));
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          {closing && <p>Depois de encerrada, ninguém mais consegue votar.</p>}

          <fieldset role="radiogroup" className="flex min-w-0 flex-col gap-2">
            <legend className="mb-1 text-sm font-bold">
              {closing ? "Quando encerrar" : "Quando abrir"}
            </legend>
            {whenOptions.map((option) => (
              <div key={option.value} className="flex flex-col gap-2">
                <label className={choiceCard}>
                  <input
                    type="radio"
                    name="when"
                    value={option.value}
                    checked={when === option.value}
                    onChange={() => {
                      setWhen(option.value);
                      setErrors({});
                    }}
                    className="size-4 shrink-0 accent-primary"
                  />
                  {option.label}
                </label>
                {option.value === "schedule" && when === "schedule" && (
                  <DateField
                    id={closing ? closesId : opensId}
                    label={closing ? "Encerra em" : "Abre em"}
                    hint="Horário de Brasília."
                    value={closing ? closesAt : opensAt}
                    error={closing ? errors.closesAt : errors.opensAt}
                    onChange={(value) => {
                      if (closing) setClosesAt(value);
                      else setOpensAt(value);
                      clear(closing ? "closesAt" : "opensAt");
                    }}
                  />
                )}
              </div>
            ))}
          </fieldset>

          {when === "now" && kept.length > 0 && (
            <p className="text-sm text-muted-foreground">Continua valendo: {kept.join(" · ")}.</p>
          )}
          {when === "remove" && <p className="text-sm text-muted-foreground">{removal}</p>}

          {!closing && when === "schedule" && (
            <DateField
              id={closesId}
              label="Encerra em (opcional)"
              hint="Vazio: você encerra quando quiser."
              clearLabel="Limpar data de encerramento"
              value={closesAt}
              error={errors.closesAt}
              onChange={(value) => {
                setClosesAt(value);
                clear("closesAt");
              }}
            />
          )}

          {showResults && (
            <ResultsChoice
              legend="Publicação dos resultados"
              legendClassName="mb-1 text-sm font-bold"
              options={options}
              fieldId={resultsId}
              mode={resultsMode}
              at={resultsAt}
              error={errors.resultsAt}
              onModeChange={(value) => {
                setResultsMode(value);
                clear("resultsAt");
              }}
              onAtChange={(value) => {
                setResultsAt(value);
                clear("resultsAt");
              }}
            />
          )}

          {showResults && hasDate && (
            <CountdownModeField
              value={countdownMode}
              error={errors.countdownMode}
              onChange={setCountdownMode}
            />
          )}
          <FieldError message={errors.form} />
          <FieldError message={errors.resolution} />
        </div>
        <div className={dialogFooterClass}>
          <DialogClose render={<Button type="button" variant="outline" size="xl" />}>
            Cancelar
          </DialogClose>
          <Button type="submit" size="xl" className="px-7 font-black" disabled={pending}>
            {pending ? "Salvando..." : submitLabel}
          </Button>
        </div>
      </form>
    </>
  );
}

/** Campo de data e hora; com `clearLabel`, ganha o botão de limpar (alvos de 44 px). */
function DateField({
  id,
  label,
  hint,
  clearLabel,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  clearLabel?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="flex gap-2">
        <Input
          id={id}
          type="datetime-local"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          className="h-11 min-w-0 flex-1"
        />
        {clearLabel && (
          <Button
            type="button"
            variant="outline"
            size="xl"
            aria-label={clearLabel}
            disabled={value === ""}
            onClick={() => {
              onChange("");
              // O botão se desativa: o foco volta para o campo.
              document.getElementById(id)?.focus();
            }}
          >
            Limpar
          </Button>
        )}
      </div>
    </Field>
  );
}
