"use client";

import { GripVerticalIcon } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { reorderCategories } from "@/actions/admin/categories";
import { CategoryFormDialog } from "@/components/admin/category-form-dialog";
import { plural } from "@/components/admin/format";
import { categoryBandStyle } from "@/components/awards/theme";
import type { CategoryListItem } from "@/lib/queries";
import { useSortable } from "@/components/admin/use-sortable";
import { moveItem } from "@/lib/reorder";
import { cn } from "@/lib/utils";

export function SortableCategoryList({ categories }: { categories: CategoryListItem[] }) {
  const [list, setList] = useOptimistic(categories);
  const [, startTransition] = useTransition();
  const [announcement, setAnnouncement] = useState("");

  function reorder(from: number, to: number) {
    const next = moveItem(list, from, to);
    setAnnouncement(`${list[from].name}: posição ${to + 1} de ${list.length}`);
    startTransition(async () => {
      setList(next);
      const result = await reorderCategories(next.map((category) => category.id));
      if (!result.ok) toast.error(result.message);
    });
  }

  const { drag, listRef, hintId, handleProps, itemStyle } = useSortable<HTMLUListElement>(
    list,
    reorder,
  );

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
          return (
            <li
              key={category.id}
              className={cn(
                "flex items-center gap-2 rounded-xl bg-card px-3 py-2.5 sm:gap-3.5 sm:px-3.5",
                dragged && "relative z-10 shadow-lg ring-2 ring-primary",
                drag && !dragged && "transition-transform motion-reduce:transition-none",
              )}
              style={itemStyle(index)}
            >
              <button
                type="button"
                aria-label={`Mover ${category.name}`}
                className={cn(
                  "flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  dragged && "cursor-grabbing text-foreground",
                )}
                {...handleProps(category.id, index)}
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
