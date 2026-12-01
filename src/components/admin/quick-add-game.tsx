"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { lookupSteamGame, quickAddGame } from "@/actions/admin/games";
import { Field, FieldError } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseSteamAppId } from "@/lib/steam";
import type { FormState, SteamLookupDTO } from "@/lib/types";

type Category = { id: number; name: string };

/** Cadastro de um jogo em duas etapas: buscar o link da Steam e confirmar. */
export function QuickAddGame({ categories }: { categories: Category[] }) {
  // O Next preserva o estado entre navegações; e depois de cadastrar recomeça.
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  return (
    <QuickAdd
      key={`${bfcacheId}:${round}`}
      categories={categories}
      onReset={() => setRound((count) => count + 1)}
    />
  );
}

/** O resultado da busca e o link que o gerou. */
type Found = SteamLookupDTO & { steamUrl: string };

function QuickAdd({ categories, onReset }: { categories: Category[]; onReset: () => void }) {
  const [steamUrl, setSteamUrl] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string>();
  const [searching, startSearch] = useTransition();
  // Respostas de buscas antigas (o link mudou no meio) são ignoradas.
  const latest = useRef(0);

  function search(event: React.FormEvent) {
    event.preventDefault();
    if (!parseSteamAppId(steamUrl)) {
      setError("Use o link da página do jogo: https://store.steampowered.com/app/...");
      return;
    }
    setError(undefined);
    const request = ++latest.current;
    startSearch(async () => {
      const result = await lookupSteamGame(steamUrl);
      if (request !== latest.current) return;
      if (result.ok) setFound({ ...result.data, steamUrl });
      else setError(result.message);
    });
  }

  return (
    <section
      aria-label="Cadastro rápido"
      className="flex flex-col gap-4 rounded-xl border border-dashed border-primary/40 bg-card p-4.5"
    >
      {/* noValidate: a mensagem de link inválido é a nossa. */}
      <form noValidate onSubmit={search} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-[1_1_20rem] flex-col gap-1.5">
          <Label htmlFor="quick-steam" className="font-bold">
            Cadastro rápido pelo link da Steam
          </Label>
          <Input
            id="quick-steam"
            type="url"
            placeholder="https://store.steampowered.com/app/..."
            maxLength={500}
            value={steamUrl}
            onChange={(event) => {
              setSteamUrl(event.target.value);
              latest.current++;
              setFound(null);
              setError(undefined);
            }}
            aria-invalid={error !== undefined}
            className="h-11"
          />
        </div>
        <Button type="submit" variant="secondary" size="xl" className="px-5" disabled={searching}>
          {searching ? "Buscando..." : "Buscar na Steam"}
        </Button>
      </form>
      <FieldError message={error} />

      {found?.duplicate && (
        <p role="status" className="flex flex-wrap items-center gap-x-3">
          Este jogo já está cadastrado
          <Link
            href={`/admin/jogos/${found.duplicate.id}`}
            className="flex min-h-11 items-center text-primary underline"
          >
            Editar {found.duplicate.name}
          </Link>
        </p>
      )}
      {found && !found.duplicate && (
        <Confirm key={found.appId} found={found} categories={categories} onReset={onReset} />
      )}
    </section>
  );
}

function Confirm({
  found,
  categories,
  onReset,
}: {
  found: Found;
  categories: Category[];
  onReset: () => void;
}) {
  const [name, setName] = useState(found.name ?? "");
  const [selected, setSelected] = useState<number[]>([]);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await quickAddGame(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Jogo cadastrado.");
        onReset();
      }
      return result;
    },
    {},
  );
  const errors = state.fieldErrors ?? {};

  return (
    <form
      aria-label="Confirmar cadastro"
      className="flex flex-col gap-4 border-t pt-4"
      // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
    >
      <input type="hidden" name="steamUrl" value={found.steamUrl} />
      <div className="flex flex-wrap items-start gap-4">
        <CoverPreview src={found.coverUrl} />
        <div className="min-w-0 flex-[1_1_16rem]">
          <Field
            id="quick-name"
            label="Nome"
            hint={
              found.name === null ? "Não foi possível obter o nome na Steam; digite-o." : undefined
            }
            error={errors.name}
          >
            <Input
              id="quick-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              required
              className="h-11"
            />
          </Field>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-bold">Categorias (opcional)</legend>
        {categories.length === 0 && (
          <p className="text-muted-foreground">
            A edição ativa ainda não tem categorias.{" "}
            <Link href="/admin/categorias" className="underline">
              Criar categoria
            </Link>
          </p>
        )}
        <div className="flex flex-wrap gap-x-5">
          {categories.map((category) => (
            <Label key={category.id} className="min-h-11">
              <Checkbox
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
        </div>
        {selected.map((id) => (
          <input key={id} type="hidden" name="categoryIds" value={id} />
        ))}
        <FieldError message={errors.categoryIds} />
      </fieldset>

      <FieldError message={errors.steamUrl ?? (state.ok ? undefined : state.message)} />
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" size="xl" className="px-7 font-black" disabled={pending}>
          {pending ? "Cadastrando..." : "Cadastrar"}
        </Button>
        <Button type="button" variant="outline" size="xl" onClick={onReset} disabled={pending}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function CoverPreview({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Não foi possível carregar a prévia da capa.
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
      className="aspect-[460/215] w-full max-w-60 rounded-lg border object-cover"
    />
  );
}
