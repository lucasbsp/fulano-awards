"use client";

import { DownloadIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CategoryResults } from "@/components/results/category-results";
import type { CategoryResultDTO, VotingStatus } from "@/lib/types";

type Props = {
  results: {
    edition: { name: string; year: number };
    categories: CategoryResultDTO[];
  };
  status: VotingStatus;
  /** "DD/MM/AAAA às HH:mm", formatado no servidor. */
  generatedAt: string;
};

/** Resultados (parciais ou finais) em um diálogo sobre o painel. */
export function ResultsDialog({ results, status, generatedAt }: Props) {
  const router = useRouter();
  const { edition, categories } = results;
  const closed = status === "closed";
  const count = categories.length;

  return (
    // Ao abrir, relê a página para trazer os votos mais recentes.
    <Dialog onOpenChange={(open) => open && router.refresh()}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="mt-1 flex min-h-11 items-center text-primary underline"
          />
        }
      >
        {closed ? "Ver resultados" : "Ver resultados parciais"}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="flex h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 border-t-4 border-t-primary p-0 sm:h-[min(41rem,calc(100dvh-3rem))] sm:max-w-[min(47.5rem,calc(100%-3rem))]"
      >
        <div className="flex items-start justify-between gap-3 px-3 pt-4 pb-3.5 sm:px-5">
          <div className="min-w-0">
            <DialogTitle className="text-xl font-black">
              {closed ? "Resultados" : "Resultados parciais"}
            </DialogTitle>
            <DialogDescription className="mt-1.5 wrap-anywhere">
              {edition.name} ({edition.year}) ·{" "}
              {count === 1 ? "1 categoria" : `${count} categorias`}
              {!closed && ` · Atualizado em ${generatedAt}`}
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-xl"
                aria-label="Fechar"
              />
            }
          >
            <XIcon aria-hidden />
          </DialogClose>
        </div>

        {/* Só esta área rola; com o foco nela, as setas do teclado rolam a lista. */}
        <div
          role="region"
          aria-label="Resultados por categoria"
          tabIndex={0}
          className="mx-2.5 flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto rounded-md *:shrink-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:mx-5"
        >
          {!closed && (
            <p role="status" className="rounded-md border bg-muted px-3 py-2.5">
              Prévia visível só para administradores: a votação não foi
              encerrada.
            </p>
          )}
          {count === 0 ? (
            <p className="text-muted-foreground">
              Nenhuma categoria cadastrada.
            </p>
          ) : (
            categories.map((category) => (
              <CategoryResults key={category.categoryId} category={category} />
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-4 sm:px-5">
          <p className="text-[0.8125rem] text-muted-foreground">
            Atualizado em {generatedAt}
          </p>
          <div className="ml-auto flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
            <DialogClose
              render={<Button type="button" variant="outline" size="xl" />}
            >
              Fechar
            </DialogClose>
            {/* <a>, não <Link>: é um download, não uma navegação. */}
            <a
              href="/api/admin/export"
              download
              className={buttonVariants({ size: "xl" })}
            >
              <DownloadIcon aria-hidden />
              Exportar CSV
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
