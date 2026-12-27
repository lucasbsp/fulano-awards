"use client";

import { Volume2Icon, VolumeXIcon } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Confetti } from "@/components/ceremony/confetti";
import { useLiveReveal } from "@/components/ceremony/use-live-reveal";
import { OrderStep } from "@/components/ceremony/order-step";
import { Nominees, Opening, Summary, Suspense, Winner } from "@/components/ceremony/scenes";
import { createCeremonySound, type CeremonySound } from "@/components/ceremony/sound";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  advanceLabel,
  keyAction,
  lastPosition,
  sceneAt,
  type CeremonyCategory,
} from "@/lib/ceremony";
import type { CeremonyData } from "@/lib/queries";

/** Intervalo mínimo entre avanços (clique duplo ou passador com repique). */
const MIN_STEP_MS = 300;

type Run = { categories: CeremonyCategory[]; position: number };

/** Botões que não devem tomar o foco no clique: o espaço continua avançando. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export function Ceremony({
  data,
  logoUrl,
  siteName,
  tones,
}: {
  data: CeremonyData;
  logoUrl: string | null;
  siteName: string;
  tones: { fill: string; outline: string };
}) {
  // `null` = preparo. A lista fica congelada do começo ao fim.
  const [run, setRun] = useState<Run | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [volume, setVolume] = useState(100);
  const sound = useRef<CeremonySound | null>(null);
  const lastStep = useRef(0);
  const advanceButton = useRef<HTMLButtonElement>(null);
  const running = run !== null;
  const liveReveal = useLiveReveal();

  // O Next preserva o estado entre navegações: sair da página volta ao preparo.
  useLayoutEffect(
    () => () => {
      sound.current?.close();
      sound.current = null;
      setRun(null);
    },
    [],
  );

  useEffect(() => {
    if (running) advanceButton.current?.focus({ preventScroll: true });
  }, [running]);

  // O som sai daqui (clique ou tecla), nunca de um effect.
  function show(categories: CeremonyCategory[], position: number, forward = true) {
    lastStep.current = performance.now();
    sound.current?.stop();
    const scene = sceneAt(position, categories.length);
    if (forward && soundOn) {
      const { kind } = scene;
      if (kind === "suspense") sound.current?.play("drumroll");
      if (kind === "winner" || kind === "opening") sound.current?.play("fanfare");
    }
    if (scene.kind === "winner") liveReveal.reveal(categories[scene.index].id);
    if (scene.kind === "summary") liveReveal.publish();
    window.scrollTo(0, 0);
    setRun({ categories, position });
  }

  function start(categories: CeremonyCategory[], live: boolean) {
    liveReveal.start(live, data.liveStamp);
    sound.current ??= createCeremonySound(volume / 100);
    show(categories, 0);
  }

  function changeVolume(next: number) {
    setVolume(next);
    sound.current?.setVolume(next / 100);
  }

  const muted = !soundOn || volume === 0;

  function toggleSound() {
    if (!muted) sound.current?.stop();
    // Ligar com o volume zerado não teria efeito.
    else if (volume === 0) changeVolume(100);
    setSoundOn(muted);
  }

  function exit() {
    sound.current?.stop();
    window.scrollTo(0, 0);
    setRun(null);
  }

  function step(delta: 1 | -1) {
    if (!run || performance.now() - lastStep.current < MIN_STEP_MS) return;
    const position = run.position + delta;
    if (position < 0 || position > lastPosition(run.categories.length)) return;
    show(run.categories, position, delta === 1);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !run) return;
    // Tecla segurada não pode pular o suspense (inclui o Enter sobre o botão).
    if (event.key === "Enter" && event.repeat) return event.preventDefault();
    const action = keyAction(event.key);
    if (!action) return;
    // Com o foco no volume, as setas ajustam o volume.
    if (event.key.startsWith("Arrow") && (event.target as Element).closest("input")) return;
    // O espaço sobre um botão já gera o clique dele.
    if (event.key === " " && (event.target as Element).closest("button, a")) {
      if (event.repeat) event.preventDefault();
      return;
    }
    // No resumo, o "avançar" fica livre para rolar; recomeçar é só pelo botão.
    if (action === "next" && run.position === lastPosition(run.categories.length)) return;
    event.preventDefault();
    if (!event.repeat) step(action === "next" ? 1 : -1);
  });

  useEffect(() => {
    if (!running) return;
    // Alguns passadores mandam F5: pedir confirmação antes de recarregar.
    const confirmLeave = (event: BeforeUnloadEvent) => event.preventDefault();
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    window.addEventListener("beforeunload", confirmLeave);
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("beforeunload", confirmLeave);
    };
  }, [running]);

  // Capas carregadas antes de aparecerem.
  useEffect(() => {
    if (!running) return;
    for (const category of data.categories) {
      for (const { imageUrl } of category.nominees) {
        if (!imageUrl) continue;
        const image = new window.Image();
        image.referrerPolicy = "no-referrer";
        image.src = imageUrl;
      }
    }
  }, [running, data.categories]);

  if (!run) return <OrderStep data={data} onStart={start} />;

  const { categories, position } = run;
  const scene = sceneAt(position, categories.length);
  const last = lastPosition(categories.length);
  const category = "index" in scene ? categories[scene.index] : null;

  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ "--ceremony-fill": tones.fill, "--ceremony-outline": tones.outline } as CSSProperties}
    >
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm text-muted-foreground sm:px-7">
        <div className="flex flex-wrap items-center gap-x-3">
          <p>
            {"index" in scene && `Categoria ${scene.index + 1} de ${categories.length}`}
          </p>
          {/* Só para quem apresenta: a falha não trava a cerimônia. */}
          <p role="status" className="text-primary">
            {liveReveal.warning}
          </p>
          {liveReveal.warning && (
            <button
              type="button"
              className="min-h-11 underline underline-offset-4"
              onMouseDown={keepFocus}
              onClick={liveReveal.retry}
            >
              Tentar de novo
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Um controle só: o ícone silencia e o deslizante ajusta. */}
          <div className="flex h-11 items-center gap-1 rounded-lg border border-input pr-3">
            <Button
              variant="ghost"
              className="size-11"
              aria-label={muted ? "Ligar o som" : "Desligar o som"}
              title={muted ? "Ligar o som" : "Desligar o som"}
              onMouseDown={keepFocus}
              onClick={toggleSound}
            >
              {muted ? <VolumeXIcon aria-hidden /> : <Volume2Icon aria-hidden />}
            </Button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={muted ? 0 : volume}
              aria-label="Volume"
              className="h-10 w-24 cursor-pointer accent-primary sm:w-28"
              onChange={(event) => {
                const next = Number(event.target.value);
                changeVolume(next);
                setSoundOn(next > 0);
              }}
              // Solto o mouse, o foco volta: o passador de slides continua avançando.
              onPointerUp={() => advanceButton.current?.focus({ preventScroll: true })}
            />
          </div>
          {/* Sair leva ao painel; a limpeza da página para o som e volta ao preparo. */}
          <Link href="/admin" className={buttonVariants({ variant: "outline", size: "xl" })}>
            Sair
          </Link>
        </div>
      </div>

      {/* A chave reinicia as animações a cada cena. */}
      <div
        key={position}
        aria-live="polite"
        className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-3 text-center sm:gap-5 sm:px-12"
      >
        {scene.kind === "opening" && (
          <Opening title={data.title} logoUrl={logoUrl} siteName={siteName} />
        )}
        {category && scene.kind === "nominees" && <Nominees category={category} />}
        {category && scene.kind === "suspense" && <Suspense category={category} />}
        {category && scene.kind === "winner" && <Winner category={category} />}
        {scene.kind === "summary" && <Summary categories={categories} year={data.year} />}
      </div>

      <div className="sticky bottom-0 z-30 flex justify-center gap-3 bg-background px-4 py-4">
        <Button
          variant="outline"
          className="h-13 px-6 text-base"
          onMouseDown={keepFocus}
          onClick={() => (position === 0 ? exit() : step(-1))}
        >
          Voltar
        </Button>
        {position !== last && (
          <Button
            ref={advanceButton}
            className="h-13 px-8 text-lg font-black sm:px-10"
            onClick={() => step(1)}
          >
            {advanceLabel(position, categories.length)}
          </Button>
        )}
      </div>

      {(scene.kind === "winner" || scene.kind === "summary") && <Confetti key={`confetti-${position}`} />}
    </div>
  );
}
