"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  announcementText,
  countdownCaption,
  countdownPlan,
  dateLine,
  remaining,
  type LiveKind,
  type Remaining,
} from "@/lib/countdown";
import { formatBrasilia } from "@/lib/schedule";
import type { EditionDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type CountdownEdition = Pick<
  EditionDTO,
  | "votingStatus"
  | "opensAt"
  | "closesAt"
  | "hideResults"
  | "resultsAt"
  | "countdownMode"
  | "serverNow"
>;

/** `banner`: abaixo do selo de status; `box`: dentro da caixa dourada do aviso. */
type Slot = "banner" | "box";

const dateLineClass =
  "mx-auto mt-4 w-fit max-w-full border-2 border-[#5a3d00] bg-[#fff1c7] px-3 py-1.5 text-sm font-bold text-balance text-[#3a2800] shadow-[2px_2px_0_#5a3d00] sm:text-base";

/**
 * Contagem regressiva (ou a linha de data) para os eleitores. Só aparece quando a
 * edição tem data relevante; sem data nada é desenhado.
 */
export function Countdown({ edition, slot }: { edition: CountdownEdition; slot: Slot }) {
  // Com a hora do banco, uma publicação já vencida deixa de ser contada.
  const plan = countdownPlan(edition, Date.parse(edition.serverNow));
  if (!plan) return null;

  // Depois de encerrada, o selo e o aviso já dizem que acabou: nada a acrescentar.
  if (plan.kind === "ended") return null;

  const when = formatBrasilia(new Date(plan.target));
  if (edition.countdownMode === "none") {
    if (slot !== "banner") return null;
    return (
      <p className={dateLineClass}>{dateLine(plan.kind, when)}</p>
    );
  }
  if (edition.countdownMode !== slot) return null;

  return (
    <LiveCountdown
      // Recomeça quando o servidor manda outro prazo ou outro estado.
      key={`${plan.kind}:${plan.target}`}
      kind={plan.kind}
      target={plan.target}
      serverNow={edition.serverNow}
      when={when}
      slot={slot}
      resultsWithClosing={!edition.hideResults}
    />
  );
}

const pad = (value: number) => String(value).padStart(2, "0");

function LiveCountdown({
  kind,
  target,
  serverNow,
  when,
  slot,
  resultsWithClosing,
}: {
  kind: LiveKind;
  target: number;
  serverNow: string;
  when: string;
  slot: Slot;
  /** Os resultados ficam públicos no próprio encerramento. */
  resultsWithClosing: boolean;
}) {
  const router = useRouter();
  // Começa com a hora do servidor: servidor e navegador desenham o mesmo na hidratação.
  const [now, setNow] = useState(() => Date.parse(serverNow));

  useEffect(() => {
    // Diferença entre o relógio do servidor e o do visitante, medida ao montar.
    const offset = Date.parse(serverNow) - Date.now();
    const tick = () => setNow(Date.now() + offset);
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [serverNow]);

  const left = remaining(target, now);
  const done = left.phase === "done";

  // Zerou: pede ao servidor para reavaliar o status. Algumas tentativas extras
  // cobrem uma diferença de fração de segundo entre os relógios.
  useEffect(() => {
    if (!done) return;
    router.refresh();
    let tries = 0;
    const retry = setInterval(() => {
      if (++tries > 4) clearInterval(retry);
      else router.refresh();
    }, 4000);
    return () => clearInterval(retry);
  }, [done, router]);

  // Vermelho só para o prazo de votar; a abertura iminente não é urgência.
  const urgent = kind === "closing" && left.phase === "last-hour";
  const inBanner = slot === "banner";

  if (done) {
    return (
      <div
        role="status"
        data-countdown={kind}
        className={cn(
          inBanner
            ? "mx-auto mt-6 w-fit max-w-full border-2 border-[#5a3d00] bg-[#fff1c7] px-4 py-2 text-base font-black text-[#3a2800] uppercase shadow-[3px_3px_0_#5a3d00] sm:text-xl"
            : "mt-5 border-t border-primary/40 pt-5",
        )}
      >
        {kind === "closing" ? (
          <p>
            Votação encerrada.{" "}
            {resultsWithClosing ? (
              <Link href="/resultados" className="underline underline-offset-4">
                Ver os resultados
              </Link>
            ) : (
              "Atualizando…"
            )}
          </p>
        ) : (
          <p>{announcementText(kind, left)} Atualizando…</p>
        )}
      </div>
    );
  }

  const units: { value: number; label: string }[] = [
    ...(left.phase === "days" ? [{ value: left.days, label: "dias" }] : []),
    ...(left.phase !== "last-hour" ? [{ value: left.hours, label: "horas" }] : []),
    { value: left.minutes, label: "min" },
    { value: left.seconds, label: "seg" },
  ];
  const caption = urgent ? "Últimos minutos para votar" : countdownCaption(kind);

  return (
    <div
      role="timer"
      aria-live="off"
      data-countdown={kind}
      data-phase={left.phase}
      className={cn(inBanner ? "mt-6" : "mt-5 border-t border-primary/40 pt-5")}
    >
      <p
        className={cn(
          "mx-auto w-fit font-black tracking-widest uppercase",
          inBanner
            ? urgent
              ? "border-2 border-[#5a3d00] bg-[#c62a1d] px-3 py-1 text-sm text-white shadow-[3px_3px_0_#5a3d00] motion-safe:animate-pulse sm:text-base"
              : "border-2 border-[#5a3d00] bg-[#fff1c7] px-3 py-1 text-sm text-[#3a2800] shadow-[2px_2px_0_#5a3d00] sm:text-base"
            : cn("text-sm sm:text-base", urgent && "text-destructive motion-safe:animate-pulse"),
        )}
      >
        {caption}
      </p>
      <ul
        aria-hidden
        className={cn(
          "mx-auto flex max-w-lg justify-center",
          inBanner ? "mt-3 gap-2 sm:gap-3" : "mt-3 gap-2",
        )}
      >
        {units.map(({ value, label }) => (
          <li
            key={label}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center",
              inBanner
                ? cn(
                    "max-w-24 border-2 border-[#5a3d00] py-2 shadow-[3px_3px_0_#5a3d00]",
                    urgent ? "bg-[#c62a1d] text-white" : "bg-[#fff1c7] text-[#3a2800]",
                  )
                : cn(
                    "max-w-20 rounded-md border-2 bg-black/30 py-1.5",
                    urgent ? "border-destructive text-destructive" : "border-primary text-primary",
                  ),
            )}
          >
            <span
              className={cn(
                "leading-none font-black tabular-nums",
                inBanner ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl",
              )}
            >
              {label === "dias" ? value : pad(value)}
            </span>
            <span
              className={cn(
                "mt-1 font-bold tracking-wider uppercase",
                inBanner ? "text-xs sm:text-sm" : "text-xs",
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ul>
      <p
        className={cn(
          "mx-auto max-w-prose text-balance",
          inBanner
            ? "mt-4 w-fit max-w-full border-2 border-[#5a3d00] bg-[#fff1c7] px-3 py-1 text-xs font-bold text-[#3a2800] shadow-[2px_2px_0_#5a3d00] sm:text-sm"
            : "mt-3 text-xs font-normal text-primary/80 normal-case sm:text-sm",
        )}
      >
        {dateLine(kind, when)}
      </p>
      <Announcement kind={kind} left={left} />
    </div>
  );
}

/** Leitor de tela: avisa só quando o texto muda (no máximo a cada minuto). */
function Announcement({ kind, left }: { kind: LiveKind; left: Remaining }) {
  return (
    <p className="sr-only" aria-live="polite" aria-atomic>
      {announcementText(kind, left)}
    </p>
  );
}

