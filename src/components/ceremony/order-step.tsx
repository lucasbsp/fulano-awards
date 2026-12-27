"use client";

import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveCeremonyOrder } from "@/actions/admin/ceremony";
import { useSortable } from "@/components/admin/use-sortable";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CeremonyCategory } from "@/lib/ceremony";
import { formatShort } from "@/lib/countdown";
import type { CeremonyData } from "@/lib/queries";
import { moveItem } from "@/lib/reorder";
import { cn } from "@/lib/utils";

export function OrderStep({
  data,
  onStart,
}: {
  data: CeremonyData;
  onStart: (categories: CeremonyCategory[], live: boolean) => void;
}) {
  // Vem marcada quando a revelação já está em andamento (retomada).
  const [live, setLive] = useState(data.liveRevealed !== null);
  const revealed = data.liveRevealed ?? 0;
  const [list, setList] = useOptimistic(data.categories);
  const [, startTransition] = useTransition();
  const [announcement, setAnnouncement] = useState("");

  function move(from: number, to: number) {
    if (to < 0 || to >= list.length) return;
    const next = moveItem(list, from, to);
    setAnnouncement(`${list[from].name}: posição ${to + 1} de ${list.length}`);
    startTransition(async () => {
      setList(next);
      const result = await saveCeremonyOrder(next.map((category) => category.id));
      if (!result.ok) toast.error(result.message);
    });
  }

  const { drag, listRef, hintId, handleProps, itemStyle } = useSortable<HTMLOListElement>(
    list,
    move,
  );

  const spoiler = data.resultsPublic
    ? "Os resultados já estão públicos. Para manter a surpresa, oculte-os no painel."
    : data.resultsAt
      ? `Os resultados serão publicados em ${formatShort(new Date(data.resultsAt), new Date(data.serverNow))}.`
      : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 px-4 py-8 text-center">
      <p className="text-sm text-muted-foreground">Só você vê esta tela</p>
      <h1 className="text-3xl font-black">Ordem das categorias</h1>
      {list.length === 0 ? (
        <p className="text-muted-foreground">
          Nenhuma categoria recebeu votos: não há o que revelar.
        </p>
      ) : (
        <p className="text-muted-foreground">
          A primeira da lista é revelada primeiro. Deixe a principal por último.
        </p>
      )}
      {spoiler && (
        <p role="status" className="w-full rounded-lg border bg-muted p-3">
          {spoiler}
        </p>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <p id={hintId} className="sr-only">
        Arraste ou use as setas para mudar a posição
      </p>
      {/* A ordem no DOM não muda durante o arraste: os itens só se deslocam. */}
      <ol ref={listRef} className="flex w-full flex-col gap-2">
        {list.map((category, index) => (
          <li
            key={category.id}
            className={cn(
              "flex items-center gap-2 rounded-lg bg-card p-2 text-left",
              drag?.from === index && "relative z-10 shadow-lg ring-2 ring-primary",
              drag && drag.from !== index && "transition-transform motion-reduce:transition-none",
            )}
            style={itemStyle(index)}
          >
            <button
              type="button"
              aria-label={`Mover ${category.name}`}
              className={cn(
                "flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                drag?.from === index && "cursor-grabbing text-foreground",
              )}
              {...handleProps(category.id, index)}
            >
              <GripVerticalIcon aria-hidden className="size-5" />
            </button>
            <span className="min-w-0 flex-1 text-lg font-bold wrap-anywhere">{category.name}</span>
            {/* aria-disabled, não disabled: na ponta o botão não perde o foco. */}
            <Button
              variant="secondary"
              className="size-11 aria-disabled:opacity-40"
              aria-label={`Subir ${category.name}`}
              aria-disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
            <Button
              variant="secondary"
              className="size-11 aria-disabled:opacity-40"
              aria-label={`Descer ${category.name}`}
              aria-disabled={index === list.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowDownIcon aria-hidden />
            </Button>
          </li>
        ))}
      </ol>
      {data.skipped.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Ficam de fora, sem votos: {data.skipped.join(", ")}.
        </p>
      )}
      {list.length > 0 && !data.resultsPublic && (
        <label className="flex w-full cursor-pointer items-start gap-3 rounded-lg border border-primary bg-primary/10 p-3.5 text-left">
          <input
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-primary"
            checked={live}
            onChange={(event) => setLive(event.target.checked)}
          />
          <span>
            <span className="block font-bold">Liberar no site durante a apresentação</span>
            <span className="mt-1 block text-sm text-muted-foreground">
              Cada vencedor aparece em Resultados quando for revelado aqui. No resumo final, tudo é
              publicado. Para ensaiar, deixe desmarcado.
            </span>
            {data.liveRevealed !== null && (
              <span className="mt-1 block text-sm font-bold text-primary">
                Revelação em andamento:{" "}
                {revealed === 1 ? "1 categoria já liberada" : `${revealed} categorias já liberadas`}{" "}
                no site.
              </span>
            )}
          </span>
        </label>
      )}
      <div className="flex w-full flex-wrap justify-center gap-3">
        <Link href="/admin" className={buttonVariants({ variant: "outline", size: "xl" })}>
          Voltar ao painel
        </Link>
        {list.length > 0 && (
          <Button size="xl" className="font-black" onClick={() => onStart(list, live && !data.resultsPublic)}>
            Começar a cerimônia
          </Button>
        )}
      </div>
    </div>
  );
}
