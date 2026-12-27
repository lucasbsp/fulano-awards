"use client";

// Arraste de uma lista vertical, com o puxador também operável pelo teclado.
import { useId, useLayoutEffect, useRef, useState } from "react";
import { shiftFor, targetIndex } from "@/lib/reorder";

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

/**
 * `items` é a lista na ordem da tela; `onReorder` recebe origem e destino. O
 * contêiner leva `listRef`; cada item, `itemStyle`; cada puxador, `handleProps`.
 */
export function useSortable<E extends HTMLElement>(
  items: { id: number }[],
  onReorder: (from: number, to: number) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const listRef = useRef<E>(null);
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
  }, [items]);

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
      onReorder(current.from, current.to);
    }
  }

  function handleKey(event: React.KeyboardEvent, index: number) {
    const targets: Record<string, number> = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: items.length - 1,
    };
    const to = targets[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (gesture.current || to === index || to < 0 || to >= items.length) return;
    focusId.current = items[index].id;
    onReorder(index, to);
  }

  /** Propriedades do puxador do item `id`, hoje na posição `index`. */
  function handleProps(id: number, index: number) {
    return {
      ref: (element: HTMLButtonElement | null) => {
        if (!element) return;
        handles.current.set(id, element);
        return () => {
          handles.current.delete(id);
        };
      },
      "aria-describedby": hintId,
      onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => start(event, index),
      onPointerMove: move,
      onPointerUp: (event: React.PointerEvent) => finish(event, true),
      onPointerCancel: (event: React.PointerEvent) => finish(event, false),
      onLostPointerCapture: (event: React.PointerEvent) => finish(event, false),
      onKeyDown: (event: React.KeyboardEvent) => handleKey(event, index),
    };
  }

  function itemStyle(index: number): React.CSSProperties | undefined {
    if (!drag) return undefined;
    const offset =
      drag.from === index ? drag.offset : shiftFor(index, drag.from, drag.to, drag.size);
    return offset ? { transform: `translateY(${offset}px)` } : undefined;
  }

  return { drag, listRef, hintId, handleProps, itemStyle };
}
