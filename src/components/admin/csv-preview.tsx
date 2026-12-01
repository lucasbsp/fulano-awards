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
import { RESULTS_HEADER } from "@/lib/csv";
import type { VotingStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const notes: Record<VotingStatus, string | null> = {
  draft: "Prévia: a votação está em rascunho.",
  open: "Parcial: a votação ainda está aberta.",
  closed: null,
};

const numericColumns = new Set(["Ano", "Votos", "Percentual"]);

// A tabela usa `border-separate`: com `collapse` a borda do cabeçalho fixo não acompanha.
const headClass =
  "sticky top-0 border-b-2 border-primary bg-secondary px-3 py-2.5 font-bold whitespace-nowrap text-primary";
const cellClass = "border-r border-b px-3 py-2 whitespace-nowrap";

type Props = {
  fileName: string;
  /** Linhas da planilha, agrupadas por categoria (ver `buildResultsGroups`). */
  groups: string[][][];
  status: VotingStatus;
};

/** Prévia do CSV em um diálogo, sem precisar baixar o arquivo. */
export function CsvPreview({ fileName, groups, status }: Props) {
  const router = useRouter();
  const rows = groups.flatMap((group, groupIndex) =>
    group.map((cells, index) => ({
      cells,
      // Borda mais forte separando uma categoria da seguinte.
      endsGroup: index === group.length - 1 && groupIndex < groups.length - 1,
    })),
  );
  const note = notes[status];

  return (
    // Ao abrir, relê a página para a prévia trazer os votos mais recentes.
    <Dialog onOpenChange={(open) => open && router.refresh()}>
      <DialogTrigger render={<Button type="button" size="xl" />}>Visualizar planilha</DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="flex h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 border-t-4 border-t-primary p-0 sm:h-[min(40rem,calc(100dvh-3rem))] sm:max-w-[min(55rem,calc(100%-3rem))]"
      >
        <div className="flex items-start justify-between gap-3 px-3 pt-4 pb-3.5 sm:px-5">
          <div className="min-w-0">
            <DialogTitle className="text-xl font-black">Prévia da planilha</DialogTitle>
            <DialogDescription className="mt-1.5 wrap-anywhere">
              {fileName} · {rows.length === 1 ? "1 linha" : `${rows.length} linhas`}
            </DialogDescription>
          </div>
          <DialogClose
            render={<Button type="button" variant="ghost" size="icon-xl" aria-label="Fechar" />}
          >
            <XIcon aria-hidden />
          </DialogClose>
        </div>

        {rows.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-5 text-center text-muted-foreground">
            Ainda não há indicados para mostrar.
          </p>
        ) : (
          // Só esta área rola; com o foco nela, as setas do teclado rolam a tabela.
          <div
            role="region"
            aria-label="Linhas da planilha"
            tabIndex={0}
            className="mx-2.5 min-h-0 flex-1 overflow-auto rounded-md border bg-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:mx-5"
          >
            <table className="w-full min-w-[45rem] border-separate border-spacing-0 text-left">
              <thead>
                <tr>
                  {/* Numeração das linhas: só visual, não vai para o arquivo. */}
                  <th aria-hidden className={cn(headClass, "w-11")} />
                  {RESULTS_HEADER.map((title) => (
                    <th
                      key={title}
                      scope="col"
                      className={cn(headClass, numericColumns.has(title) && "text-right")}
                    >
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ cells, endsGroup }, rowIndex) => {
                  const separator = endsGroup && "border-b-2 border-b-foreground/30";
                  return (
                    <tr key={rowIndex} className="hover:bg-muted">
                      <td
                        aria-hidden
                        className={cn(
                          cellClass,
                          "bg-card text-right text-muted-foreground tabular-nums",
                          separator,
                        )}
                      >
                        {rowIndex + 1}
                      </td>
                      {cells.map((value, column) => (
                        <td
                          key={RESULTS_HEADER[column]}
                          className={cn(
                            cellClass,
                            numericColumns.has(RESULTS_HEADER[column]) && "text-right tabular-nums",
                            separator,
                          )}
                        >
                          {value}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-4 sm:px-5">
          {note && <p className="text-[0.8125rem] text-muted-foreground">{note}</p>}
          <div className="ml-auto flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
            <DialogClose render={<Button type="button" variant="outline" size="xl" />}>
              Fechar
            </DialogClose>
            {/* <a>, não <Link>: é um download, não uma navegação. */}
            <a href="/api/admin/export" download className={buttonVariants({ size: "xl" })}>
              <DownloadIcon aria-hidden />
              Baixar CSV
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
