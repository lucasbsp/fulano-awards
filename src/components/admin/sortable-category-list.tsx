"use client";

import { GripVerticalIcon } from "lucide-react";
import { useId, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { reorderCategories } from "@/actions/admin/categories";
import { CategoryFormDialog } from "@/components/admin/category-form-dialog";
import { plural } from "@/components/admin/format";
import { categoryBandStyle } from "@/components/awards/theme";
import type { CategoryListItem } from "@/lib/queries";
import { moveItem, shiftFor, targetIndex } from "@/lib/reorder";
import { cn } from "@/lib/utils";

/** Quanto o ponteiro anda antes de o arraste começar. */
const DRAG_THRESHOLD = 4;
/** Distância das bordas da janela em que a página rola sozinha. */
const SCROLL_EDGE = 64;
const SCROLL_STEP = 12;

/** O gesto em andamento; as medidas são em coordenadas da página. */
type Gesture = {
  pointerId: number;
  from: number;
  to: number;
  startY: number;
  clientY: number;
  midpoints: number[];
  /** Altura do arrastado somada ao espaço entre os itens. */
  size: number;
  minOffset: number;
  maxOffset: number;
  started: boolean;
};

type Drag = { from: number; to: number; size: number; offset: number };

export function SortableCategoryList({ categories }: { categories: CategoryListItem[] }) {
  const [list, setList] = useOptimistic(categories);
  const [, startTransition] = useTransition();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const listRef = useRef<HTMLUListElement>(null);
  const handles = useRef(new Map<number, HTMLButtonElement>());
  const gesture = useRef<Gesture | null>(null);
  const frame = useRef(0);
  const focusId = useRef<number | null>(null);
  const hintId = useId();

  // O Next preserva o estado entre navegações: não voltar no meio de um arraste.
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      gesture.current = null;
      setDrag(null);
    },
    [],
  );

  // Mover o item no DOM pode tirar o foco do puxador.
  useLayoutEffect(() => {
    const id = focusId.current;
    if (id === null) return;
    focusId.current = null;
    handles.current.get(id)?.focus();
  }, [list]);

  function reorder(from: number, to: number) {
    const next = moveItem(list, from, to);
    setAnnouncement(`${list[from].name}: posição ${to + 1} de ${list.length}`);
    startTransition(async () => {
      setList(next);
      const result = await reorderCategories(next.map((category) => category.id));
      if (!result.ok) toast.error(result.message);
    });
  }

  function update() {
    const current = gesture.current;
    if (!current) return;
    const delta = current.clientY + window.scrollY - current.startY;
    if (!current.started) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return;
      current.started = true;
      frame.current = requestAnimationFrame(autoScroll);
    }
    const { from, size } = current;
    current.to = targetIndex(current.midpoints, from, current.midpoints[from] + delta);
    // Só o desenho fica preso à lista: o destino usa o deslocamento inteiro.
    const offset = Math.min(Math.max(delta, current.minOffset), current.maxOffset);
    const next = { from, to: current.to, size, offset };
    setDrag((shown) =>
      shown && shown.to === next.to && shown.offset === next.offset ? shown : next,
    );
  }

  function autoScroll() {
    const current = gesture.current;
    if (!current) return;
    if (current.clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_STEP);
    else if (current.clientY > window.innerHeight - SCROLL_EDGE) window.scrollBy(0, SCROLL_STEP);
    update();
    frame.current = requestAnimationFrame(autoScroll);
  }

  function start(event: React.PointerEvent<HTMLButtonElement>, from: number) {
    if (event.button !== 0 || gesture.current || !listRef.current) return;
    const rects = Array.from(listRef.current.children, (item) => {
      const { top, bottom } = item.getBoundingClientRect();
      return { top: top + window.scrollY, bottom: bottom + window.scrollY };
    });
    const own = rects[from];
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
    // Sem seleção de texto durante o arraste; o foco é dado à mão.
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = {
      pointerId: event.pointerId,
      from,
      to: from,
      startY: event.clientY + window.scrollY,
      clientY: event.clientY,
      midpoints: rects.map((rect) => (rect.top + rect.bottom) / 2),
      size: own.bottom - own.top + gap,
      minOffset: rects[0].top - own.top,
      maxOffset: rects[rects.length - 1].bottom - own.bottom,
      started: false,
    };
  }

  function move(event: React.PointerEvent) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    gesture.current.clientY = event.clientY;
    update();
  }

  function finish(event: React.PointerEvent, commit: boolean) {
    const current = gesture.current;
    if (current?.pointerId !== event.pointerId) return;
    if (commit) {
      current.clientY = event.clientY;
      update();
    }
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    setDrag(null);
    if (commit && current.started && current.to !== current.from) {
      reorder(current.from, current.to);
    }
  }

  function handleKey(event: React.KeyboardEvent, index: number) {
    const targets: Record<string, number> = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: list.length - 1,
    };
    const to = targets[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (gesture.current || to === index || to < 0 || to >= list.length) return;
    focusId.current = list[index].id;
    reorder(index, to);
  }

  return (
    <>
      <p id={hintId} className="sr-only">
        Arraste ou use as setas para mudar a posição
      </p>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {/* A ordem no DOM não muda durante o arraste: os itens só se deslocam. */}
      <ul ref={listRef} className="flex flex-col gap-2">
        {list.map((category, index) => {
          const dragged = drag?.from === index;
          const offset = !drag
            ? 0
            : dragged
              ? drag.offset
              : shiftFor(index, drag.from, drag.to, drag.size);
          return (
            <li
              key={category.id}
              className={cn(
                "flex items-center gap-2 rounded-xl bg-card px-3 py-2.5 sm:gap-3.5 sm:px-3.5",
                dragged && "relative z-10 shadow-lg ring-2 ring-primary",
                drag && !dragged && "transition-transform motion-reduce:transition-none",
              )}
              style={offset ? { transform: `translateY(${offset}px)` } : undefined}
            >
              <button
                type="button"
                ref={(element) => {
                  if (!element) return;
                  handles.current.set(category.id, element);
                  return () => {
                    handles.current.delete(category.id);
                  };
                }}
                aria-label={`Mover ${category.name}`}
                aria-describedby={hintId}
                className={cn(
                  "flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  dragged && "cursor-grabbing text-foreground",
                )}
                onPointerDown={(event) => start(event, index)}
                onPointerMove={move}
                onPointerUp={(event) => finish(event, true)}
                onPointerCancel={(event) => finish(event, false)}
                onLostPointerCapture={(event) => finish(event, false)}
                onKeyDown={(event) => handleKey(event, index)}
              >
                <GripVerticalIcon aria-hidden className="size-5" />
              </button>
              <span
                aria-hidden
                className="h-11 w-2.5 shrink-0 rounded"
                style={categoryBandStyle(index, category.color, true)}
              />
              <div className="min-w-0 flex-1">
                <h2 className="font-bold wrap-anywhere">{category.name}</h2>
                <p className="mt-0.5 text-[0.8125rem] wrap-anywhere text-muted-foreground">
                  #{category.slug} · {plural(category.games.length, "jogo", "jogos")} ·{" "}
                  {plural(category.voteCount, "voto", "votos")}
                </p>
              </div>
              <CategoryFormDialog category={category} tone={index} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
