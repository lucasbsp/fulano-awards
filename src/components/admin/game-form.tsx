"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { toast } from "sonner";
import { saveGame } from "@/actions/admin/games";
import { Field, FieldError } from "@/components/admin/field";
import { toastFormError, useClearableErrors } from "@/components/admin/form-errors";
import { deletedVotesWarning } from "@/components/admin/format";
import { GameCoverField } from "@/components/admin/game-cover-field";
import { GameLinksField, useGameLinks } from "@/components/admin/game-links-field";
import {
  collectSuggestions,
  hasDuplicate,
  steamAppIdOf,
  suggestedNames,
} from "@/components/admin/game-links-logic";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_COVER_BYTES } from "@/lib/cover";
import { filesError } from "@/lib/image-input";
import type { GameDetail } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Props = {
  /** Categorias da edição ativa; pode estar vazia. */
  categories: { id: number; name: string }[];
  game?: GameDetail;
};

export function GameForm(props: Props) {
  // O Next preserva o estado entre navegações; cada visita nova começa limpa.
  const { bfcacheId } = useRouter();
  // A chave inclui os dados salvos: se chegarem mais novos que os do cache do
  // cliente, o estado recomeça (salvar categorias antigas apagaria votos).
  const game = props.game;
  const saved = game
    ? [
        game.id,
        game.name,
        game.description,
        game.links,
        game.imageUrl,
        game.coverStyle,
        game.categoryIds,
      ]
    : [];
  return (
    <GameFields key={`${bfcacheId}:${JSON.stringify(saved)}`} {...props} />
  );
}

function GameFields({ categories, game }: Props) {
  const [state, formAction, pending] = useActionState(
    async (prev: Parameters<typeof saveGame>[0], formData: FormData) => {
      const result = await saveGame(prev, formData);
      // Salvar com sucesso redireciona; só os erros chegam até aqui.
      if (result) toastFormError(result);
      return result;
    },
    {},
  );
  const { errors, clear } = useClearableErrors(state);
  const isNew = !game;
  const links = useGameLinks(
    game?.links.map((link) => link.url) ?? [],
    game?.id,
  );
  const [name, setName] = useState(game?.name ?? "");
  /** Nome preenchido sozinho pela primeira leitura (jogo novo com o campo vazio). */
  const [autoFilled, setAutoFilled] = useState<{ name: string; storeName: string } | null>(null);
  const [selected, setSelected] = useState<number[]>(game?.categoryIds ?? []);
  const [fileError, setFileError] = useState<string | null>(null);
  /** Dados aguardando a confirmação de que votos serão apagados. */
  const [toConfirm, setToConfirm] = useState<FormData | null>(null);

  const suggestions = collectSuggestions(links.state, links.lookups);
  const names = suggestedNames(suggestions);
  const duplicate = hasDuplicate(links.state, links.lookups);

  // Jogo novo com o nome vazio: a primeira leitura que traz um nome preenche o campo.
  if (isNew && autoFilled === null && names.length > 0 && name.trim() === "") {
    setName(names[0].name);
    setAutoFilled(names[0]);
  }
  const otherNames = names.filter(
    (item) => item.name.trim().toLowerCase() !== name.trim().toLowerCase(),
  );

  const lostVotes = (game?.categoryIds ?? [])
    .filter((id) => !selected.includes(id))
    .reduce((sum, id) => sum + (game?.votesByCategory[id] ?? 0), 0);

  function clearLinkErrors() {
    clear(...Object.keys(errors).filter((key) => key.startsWith("link")));
  }

  function send(formData: FormData) {
    startTransition(() => formAction(formData));
  }

  return (
    <>
      <form
        className="flex flex-col gap-5"
        // Quem valida é o servidor, com a mensagem junto do campo.
        noValidate
        // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
        onSubmit={(event) => {
          event.preventDefault();
          if (duplicate) {
            toast.error("Um dos links já está em outro jogo. Remova ou troque o link para salvar.");
            return;
          }
          const formData = new FormData(event.currentTarget);
          const tooBig = filesError(formData, MAX_COVER_BYTES);
          if (tooBig) {
            setFileError(tooBig);
            toast.error(tooBig);
            return;
          }
          setFileError(null);
          if (lostVotes > 0) setToConfirm(formData);
          else send(formData);
        }}
      >
        {game && <input type="hidden" name="id" value={game.id} />}

        <Field id="game-name" label="Nome" error={errors.name}>
          <Input
            id="game-name"
            name="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clear("name");
            }}
            maxLength={120}
            required
            aria-describedby="game-name-notes"
            className="max-sm:h-11"
          />
        </Field>
        <div id="game-name-notes" role="status" aria-live="polite" className="-mt-3.5 flex flex-col gap-1 text-sm">
          {autoFilled && name === autoFilled.name && (
            <p className="text-emerald-400">
              Preenchido com o nome lido {autoFilled.storeName ? `de ${autoFilled.storeName}` : "da loja"}. Pode editar.
            </p>
          )}
          {otherNames.map((item) => (
            <p key={item.name} className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
              <span>
                Sugestão: {item.name} <span className="text-xs">({item.storeName})</span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-sm:min-h-11"
                onClick={() => {
                  setName(item.name);
                  setAutoFilled(null);
                  clear("name");
                }}
              >
                Usar
              </Button>
            </p>
          ))}
        </div>

        <Field
          id="game-description"
          label="Descrição (opcional)"
          error={errors.description}
        >
          <Textarea
            id="game-description"
            name="description"
            defaultValue={game?.description ?? ""}
            maxLength={500}
            className="max-sm:min-h-24"
          />
        </Field>

        <GameLinksField links={links} errors={errors} onEdit={clearLinkErrors} />

        <GameCoverField
          suggestions={suggestions}
          steamAppId={steamAppIdOf(links.state)}
          current={game ? { url: game.imageUrl, coverStyle: game.coverStyle } : undefined}
          error={errors.cover}
          submitError={fileError}
          onChange={() => {
            clear("cover");
            setFileError(null);
          }}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">
            Categorias (opcional)
          </legend>
          {categories.length === 0 && (
            <p className="text-sm text-muted-foreground">
              A edição ativa ainda não tem categorias.{" "}
              <Link href="/admin/categorias" className="underline">
                Criar categoria
              </Link>
            </p>
          )}
          {categories.map((category) => (
            <Label key={category.id} className="max-sm:min-h-11">
              <Checkbox
                className="max-sm:size-5"
                checked={selected.includes(category.id)}
                onCheckedChange={(checked) =>
                  setSelected((current) =>
                    checked
                      ? [...current, category.id]
                      : current.filter((id) => id !== category.id),
                  )
                }
              />
              {category.name}
            </Label>
          ))}
          {selected.map((id) => (
            <input key={id} type="hidden" name="categoryIds" value={id} />
          ))}
          <FieldError message={errors.categoryIds} />
        </fieldset>

        {state.message && <FieldError message={state.message} />}
        {duplicate && (
          <p role="alert" className="text-sm text-destructive">
            Um dos links já está em outro jogo. Remova ou troque o link para salvar.
          </p>
        )}

        <div className="flex gap-2">
          <Button
            type="submit"
            size="xl"
            className="max-sm:min-h-11 max-sm:flex-1"
            disabled={pending || duplicate}
          >
            {pending ? "Salvando..." : "Salvar"}
          </Button>
          <Link
            href="/admin/jogos"
            className={cn(
              buttonVariants({ variant: "outline", size: "xl" }),
              "max-sm:min-h-11 max-sm:flex-1",
            )}
          >
            Cancelar
          </Link>
        </div>
      </form>

      <Dialog
        open={toConfirm !== null}
        onOpenChange={(open) => !open && setToConfirm(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover o jogo de categorias?</DialogTitle>
            <DialogDescription>
              {deletedVotesWarning(lostVotes)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (toConfirm) send(toConfirm);
                setToConfirm(null);
              }}
            >
              Salvar e apagar votos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
