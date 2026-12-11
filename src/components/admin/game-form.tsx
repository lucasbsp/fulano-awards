"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { toast } from "sonner";
import { saveGame } from "@/actions/admin/games";
import { Field, FieldError } from "@/components/admin/field";
import { deletedVotesWarning } from "@/components/admin/format";
import { FILE_INPUT_CLASS } from "@/components/admin/image-field";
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
import { COVER_MIME_TYPES, MAX_COVER_BYTES } from "@/lib/cover";
import { filesError } from "@/lib/image-input";
import type { GameDetail } from "@/lib/queries";
import { parseSteamAppId, steamHeaderUrl } from "@/lib/steam";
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
        game.steamUrl,
        game.imageUrl,
        game.categoryIds,
      ]
    : [];
  return (
    <GameFields key={`${bfcacheId}:${JSON.stringify(saved)}`} {...props} />
  );
}

function GameFields({ categories, game }: Props) {
  const [state, formAction, pending] = useActionState(saveGame, {});
  const [steamUrl, setSteamUrl] = useState(game?.steamUrl ?? "");
  const [selected, setSelected] = useState<number[]>(game?.categoryIds ?? []);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  /** Dados aguardando a confirmação de que votos serão apagados. */
  const [toConfirm, setToConfirm] = useState<FormData | null>(null);

  const errors = state.fieldErrors ?? {};
  const appId = parseSteamAppId(steamUrl);
  const previewUrl = appId
    ? steamHeaderUrl(appId)
    : (filePreview ?? game?.imageUrl ?? null);

  const lostVotes = (game?.categoryIds ?? [])
    .filter((id) => !selected.includes(id))
    .reduce((sum, id) => sum + (game?.votesByCategory[id] ?? 0), 0);

  function handleFile(input: HTMLInputElement) {
    if (filePreview) URL.revokeObjectURL(filePreview);
    const file = input.files?.[0];
    if (file && file.size > MAX_COVER_BYTES) {
      // O arquivo continua no campo: o envio é barrado e o erro permanece visível.
      setFilePreview(null);
      setFileError("A imagem deve ter no máximo 4 MB.");
      return;
    }
    setFileError(null);
    setFilePreview(file ? URL.createObjectURL(file) : null);
  }

  function send(formData: FormData) {
    startTransition(() => formAction(formData));
  }

  return (
    <>
      <form
        className="flex flex-col gap-5"
        // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          const tooBig = filesError(formData, MAX_COVER_BYTES);
          if (tooBig) {
            setFileError(tooBig);
            toast.error(tooBig);
            return;
          }
          if (lostVotes > 0) setToConfirm(formData);
          else send(formData);
        }}
      >
        {game && <input type="hidden" name="id" value={game.id} />}

        <Field id="game-name" label="Nome" error={errors.name}>
          <Input
            id="game-name"
            name="name"
            defaultValue={game?.name}
            maxLength={120}
            required
            className="max-sm:h-11"
          />
        </Field>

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

        <Field
          id="game-steam"
          label="Link da Steam (opcional)"
          hint="Com o link, a capa vem da Steam."
          error={errors.steamUrl}
        >
          <Input
            id="game-steam"
            name="steamUrl"
            type="url"
            placeholder="https://store.steampowered.com/app/..."
            value={steamUrl}
            onChange={(event) => setSteamUrl(event.target.value)}
            className="max-sm:h-11"
          />
        </Field>

        <Field
          id="game-cover"
          label="Capa"
          hint={
            appId
              ? "Upload desativado: a capa do link da Steam será usada."
              : "JPEG, PNG, WebP ou AVIF de até 4 MB. Ideal: 460×215."
          }
          error={fileError ?? errors.cover}
        >
          <Input
            id="game-cover"
            name="cover"
            type="file"
            accept={COVER_MIME_TYPES.join(",")}
            disabled={appId !== null}
            onChange={(event) => handleFile(event.currentTarget)}
            className={FILE_INPUT_CLASS}
          />
        </Field>

        {previewUrl && <CoverPreview key={previewUrl} src={previewUrl} />}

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

        <div className="flex gap-2">
          <Button
            type="submit"
            size="xl"
            className="max-sm:min-h-11 max-sm:flex-1"
            disabled={pending}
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

function CoverPreview({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a prévia da capa. Confira o link ou o arquivo.
      </p>
    );
  }

  return (
    <Image
      src={src}
      alt="Prévia da capa"
      width={460}
      height={215}
      onError={() => setFailed(true)}
      className="aspect-[460/215] w-full max-w-[460px] rounded-lg border object-cover"
    />
  );
}
