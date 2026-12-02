"use client";

import { ChevronDownIcon } from "lucide-react";
import { useLayoutEffect, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { setGameCategories } from "@/actions/admin/games";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { deletedVotesWarning } from "@/components/admin/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

type Props = {
  gameId: number;
  gameName: string;
  /** Categorias da edição ativa. */
  options: { id: number; name: string }[];
  /** Categorias em que o jogo está, com os votos que tem em cada uma. */
  categories: { id: number; voteCount: number }[];
};

/** Estado normal, não um erro: categorias são opcionais. */
function NoCategory() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Sem categoria
    </Badge>
  );
}

/**
 * Muda as categorias de um jogo sem abrir o formulário. Salva ao fechar o menu
 * (ou no botão Salvar); Esc e Cancelar descartam.
 */
export function GameCategoriesSelect({
  gameId,
  gameName,
  options,
  categories,
}: Props) {
  const saved = categories.map((category) => category.id);
  const [shown, setShown] = useOptimistic(saved);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number[]>(saved);
  const [toConfirm, setToConfirm] = useState({
    categoryIds: saved,
    lostVotes: 0,
  });
  const [confirming, setConfirming] = useState(false);

  // O Next preserva o estado entre navegações: não voltar com o menu aberto.
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setConfirming(false);
    },
    [],
  );

  const shownOptions = options.filter((option) => shown.includes(option.id));

  async function save(categoryIds: number[]) {
    const result = await setGameCategories(gameId, categoryIds);
    if (result.ok) toast.success(`Categorias de ${gameName} atualizadas.`);
    return result;
  }

  function commit() {
    const unchanged =
      draft.length === saved.length && draft.every((id) => saved.includes(id));
    if (unchanged) return;

    const lostVotes = categories
      .filter((category) => !draft.includes(category.id))
      .reduce((sum, category) => sum + category.voteCount, 0);
    if (lostVotes > 0) {
      setToConfirm({ categoryIds: draft, lostVotes });
      setConfirming(true);
      return;
    }

    startTransition(async () => {
      setShown(draft);
      const result = await save(draft);
      if (!result.ok) toast.error(result.message);
    });
  }

  if (options.length === 0) return <NoCategory />;

  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next, details) => {
          if (next) {
            // Sem `disabled` durante o salvamento, para o botão não perder o foco.
            if (pending) return;
            setDraft(saved);
            setOpen(true);
            return;
          }
          setOpen(false);
          if (details.reason !== "escape-key") commit();
        }}
      >
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-auto min-h-8 max-w-full shrink flex-wrap justify-start gap-1 py-1 whitespace-normal aria-busy:opacity-60 max-sm:min-h-11 max-sm:w-full max-sm:flex-nowrap max-sm:items-center"
            />
          }
          aria-busy={pending}
          aria-label={`Categorias de ${gameName}: ${
            shownOptions.map((option) => option.name).join(", ") ||
            "nenhuma na edição ativa"
          }`}
        >
          {/* No computador os selos seguem soltos no botão (`contents`); no celular
              ficam num bloco à parte, e a seta se centraliza na vertical. */}
          <span className="contents max-sm:flex max-sm:min-w-0 max-sm:flex-1 max-sm:flex-wrap max-sm:gap-1">
            {shownOptions.length === 0 && <NoCategory />}
            {shownOptions.map((option) => (
              <Badge key={option.id} variant="secondary">
                {option.name}
              </Badge>
            ))}
          </span>
          <ChevronDownIcon aria-hidden className="max-sm:shrink-0" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="max-h-(--available-height) max-w-[calc(100vw-2rem)]"
        >
          <PopoverTitle>Categorias de {gameName}</PopoverTitle>
          <div className="flex min-h-0 flex-col overflow-y-auto px-1">
            {options.map((option) => (
              <Label key={option.id} className="py-2">
                <Checkbox
                  checked={draft.includes(option.id)}
                  onCheckedChange={(checked) =>
                    setDraft((current) =>
                      checked
                        ? [...current, option.id]
                        : current.filter((id) => id !== option.id),
                    )
                  }
                />
                {option.name}
              </Label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            {/* Fechar por aqui não passa por onOpenChange: Cancelar não salva. */}
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setOpen(false);
                commit();
              }}
            >
              Salvar
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <ConfirmAction
        open={confirming}
        onOpenChange={setConfirming}
        label="Salvar e apagar votos"
        title={`Remover ${gameName} de categorias?`}
        description={deletedVotesWarning(toConfirm.lostVotes)}
        action={() => save(toConfirm.categoryIds)}
      />
    </>
  );
}
