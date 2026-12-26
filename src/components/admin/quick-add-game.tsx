"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useRef, useState } from "react";
import { toast } from "sonner";
import { findGameByName, lookupGameLink, quickAddGame } from "@/actions/admin/games";
import { Field, FieldError } from "@/components/admin/field";
import { toastFormError, useClearableErrors } from "@/components/admin/form-errors";
import { GameCoverField } from "@/components/admin/game-cover-field";
import {
  failedEntry,
  initLinks,
  type LinkNotice,
  linkInfo,
  noticeForLookup,
  steamAppIdOf,
  type LinkSuggestion,
} from "@/components/admin/game-links-logic";
import {
  type NameCheck,
  type NameMatch,
  nameWarning,
  needsNameCheck,
  visibleSameName,
} from "@/components/admin/game-name-logic";
import { Button } from "@/components/ui/button";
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
import { MAX_COVER_BYTES } from "@/lib/cover";
import { filesError } from "@/lib/image-input";
import { parseStoreLink } from "@/lib/stores";
import type { FormState, GameLinkLookupDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

type Category = { id: number; name: string };

/** Cadastro de um jogo em duas etapas: o link de uma loja e a confirmação. */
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

/** O que a confirmação precisa saber sobre o link (a leitura é só uma sugestão). */
type Step =
  | { kind: "idle" }
  | { kind: "searching" }
  | { kind: "duplicate"; id: number; name: string }
  | { kind: "confirm"; id: number; url: string; suggestion: LinkSuggestion | null; notice: LinkNotice | null };

function QuickAdd({ categories, onReset }: { categories: Category[]; onReset: () => void }) {
  const [url, setUrl] = useState("");
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [error, setError] = useState<string>();
  // Respostas de buscas antigas (o link mudou, ou "Preencher à mão") são ignoradas.
  const latest = useRef(0);

  function toConfirm(text: string, dto: GameLinkLookupDTO | null, notice: LinkNotice | null): Step {
    const suggestion: LinkSuggestion | null =
      dto?.suggestion && (dto.suggestion.name || dto.suggestion.coverUrl)
        ? {
            key: 0,
            store: dto.store,
            storeName: dto.storeName,
            name: dto.suggestion.name,
            coverUrl: dto.suggestion.coverUrl,
            coverStyle: dto.suggestion.coverStyle,
          }
        : null;
    return { kind: "confirm", id: ++latest.current, url: text, suggestion, notice };
  }

  /** Abre a confirmação sem leitura (loja manual ou "Preencher à mão"). */
  function fillByHand(text: string, notice: LinkNotice | null) {
    setStep(toConfirm(text, null, notice));
  }

  async function search(event: React.FormEvent) {
    event.preventDefault();
    const text = url.trim();
    const parsed = parseStoreLink(text);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(undefined);
    const info = linkInfo(text);
    // Loja manual ou endereço fora do padrão: nada a consultar, vai direto para a confirmação.
    if (!info.canLookup) {
      fillByHand(
        text,
        info.staticNotice ? { tone: "info", text: info.staticNotice, duplicate: null, sameName: null } : null,
      );
      return;
    }
    const request = ++latest.current;
    setStep({ kind: "searching" });
    let next: Step;
    try {
      const result = await lookupGameLink(text);
      if (request !== latest.current) return;
      if (result.ok && result.data.duplicate) {
        next = { kind: "duplicate", ...result.data.duplicate };
      } else if (result.ok) {
        next = toConfirm(text, result.data, noticeForLookup({ url: text, status: "done", dto: result.data }));
      } else {
        next = toConfirm(text, null, noticeForLookup(failedEntry(text, info.store, result.message)));
      }
    } catch {
      // Falha de rede ou do servidor: vira aviso e o preenchimento manual continua livre.
      if (request !== latest.current) return;
      next = toConfirm(text, null, noticeForLookup(failedEntry(text, info.store)));
    }
    setStep(next);
  }

  const searching = step.kind === "searching";

  return (
    <section
      aria-label="Cadastro rápido"
      className="flex flex-col gap-4 rounded-xl border border-dashed border-primary/40 bg-card p-4.5"
    >
      {/* noValidate: a mensagem de link inválido é a nossa. */}
      <form noValidate onSubmit={(event) => void search(event)} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-[1_1_20rem] flex-col gap-1.5">
          <Label htmlFor="quick-link" className="font-bold">
            Cadastro rápido pelo link da loja
          </Label>
          <Input
            id="quick-link"
            type="url"
            placeholder="Cole o link do jogo"
            maxLength={500}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              latest.current++;
              setStep({ kind: "idle" });
              setError(undefined);
            }}
            aria-invalid={error !== undefined}
            aria-describedby={error ? "quick-link-hint quick-link-error" : "quick-link-hint"}
            className="h-11"
          />
        </div>
        {/* No celular fica entre o campo e o botão; no computador, abaixo da linha. */}
        <p id="quick-link-hint" className="basis-full text-[0.8125rem] text-muted-foreground sm:order-last">
          Steam, GOG, Nintendo, Google Play ou App Store.
        </p>
        <Button type="submit" variant="secondary" size="xl" className="px-5 max-sm:w-full" disabled={searching}>
          {searching ? "Buscando..." : "Buscar"}
        </Button>
        {searching && (
          <Button
            type="button"
            variant="outline"
            size="xl"
            className="max-sm:w-full"
            onClick={() => fillByHand(url.trim(), null)}
          >
            Preencher à mão
          </Button>
        )}
      </form>
      <div id="quick-link-error">
        <FieldError message={error} />
      </div>

      {step.kind === "duplicate" && (
        <p role="status" className="flex flex-wrap items-center gap-x-3">
          Este jogo já está cadastrado
          <Link
            href={`/admin/jogos/${step.id}`}
            className="flex min-h-11 items-center text-primary underline"
          >
            Editar {step.name}
          </Link>
        </p>
      )}
      {step.kind === "confirm" && (
        <Confirm
          key={step.id}
          url={step.url}
          suggestion={step.suggestion}
          notice={step.notice}
          categories={categories}
          onReset={onReset}
        />
      )}
    </section>
  );
}

const noticeTone: Record<LinkNotice["tone"], string> = {
  ok: "text-emerald-400",
  info: "text-muted-foreground",
  warn: "rounded-md border border-primary/60 bg-primary/10 px-2.5 py-2 text-foreground",
};

function Confirm({
  url,
  suggestion,
  notice,
  categories,
  onReset,
}: {
  url: string;
  suggestion: LinkSuggestion | null;
  notice: LinkNotice | null;
  categories: Category[];
  onReset: () => void;
}) {
  const [name, setName] = useState(suggestion?.name ?? "");
  const [selected, setSelected] = useState<number[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await quickAddGame(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Jogo cadastrado.");
        onReset();
      } else {
        toastFormError(result);
      }
      return result;
    },
    {},
  );
  const { errors, clear } = useClearableErrors(state);
  const [nameCheck, setNameCheck] = useState<NameCheck | null>(null);
  const [checking, setChecking] = useState(false);
  /** Dados aguardando a confirmação de que já existe jogo com este nome. */
  const [toConfirm, setToConfirm] = useState<{ formData: FormData; match: NameMatch } | null>(null);
  // Respostas de checagens antigas (o nome mudou no meio do caminho) são ignoradas.
  const latestCheck = useRef(0);

  /** Procura outro jogo com este nome. Nunca lança: qualquer falha segue sem aviso. */
  async function checkName(value: string): Promise<NameCheck | null> {
    if (!needsNameCheck(nameCheck, value)) return nameCheck;
    const request = ++latestCheck.current;
    try {
      const result = await findGameByName(value);
      if (!result.ok) return null;
      const next = { name: value, match: result.data };
      if (request === latestCheck.current) setNameCheck(next);
      return next;
    } catch {
      return null;
    }
  }
  // Um só aviso: o da checagem por nome ou, até ela vir, o da leitura da loja.
  const sameName = visibleSameName(nameWarning(nameCheck, name), notice?.sameName ?? null, name);

  return (
    <>
    <form
      aria-label="Confirmar cadastro"
      className="flex flex-col gap-4 border-t pt-4"
      noValidate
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
        setFileError(null);
        void (async () => {
          setChecking(true);
          const match = nameWarning(await checkName(name), name);
          setChecking(false);
          if (match) setToConfirm({ formData, match });
          else startTransition(() => formAction(formData));
        })();
      }}
    >
      <input type="hidden" name="linkUrl" value={url} />
      <input type="hidden" name="primaryLink" value={0} />

      <div role="status" aria-live="polite" className="flex flex-col gap-1 text-sm">
        {notice?.text && <p className={cn(noticeTone[notice.tone])}>{notice.text}</p>}
      </div>

      <Field
        id="quick-name"
        label="Nome"
        hint={suggestion?.name ? undefined : "Digite o nome do jogo."}
        error={errors.name}
      >
        <Input
          id="quick-name"
          name="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clear("name");
          }}
          onBlur={() => void checkName(name)}
          maxLength={120}
          className="h-11"
        />
      </Field>
      <div role="status" aria-live="polite" className="-mt-2.5 text-sm">
        {sameName && (
          <p className="text-muted-foreground">
            Já existe um jogo com este nome:{" "}
            <Link href={`/admin/jogos/${sameName.id}`} className="text-primary underline">
              {sameName.name}
            </Link>
          </p>
        )}
      </div>

      <GameCoverField
        suggestions={suggestion ? [suggestion] : []}
        steamAppId={steamAppIdOf(initLinks([url]))}
        error={errors.cover}
        submitError={fileError}
        onChange={() => {
          clear("cover");
          setFileError(null);
        }}
      />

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

      <FieldError message={errors["link-0"] ?? (state.ok ? undefined : state.message)} />
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" size="xl" className="px-7 font-black" disabled={pending || checking}>
          {pending ? "Cadastrando..." : "Cadastrar"}
        </Button>
        <Button type="button" variant="outline" size="xl" onClick={onReset} disabled={pending}>
          Cancelar
        </Button>
      </div>
    </form>

    <Dialog open={toConfirm !== null} onOpenChange={(open) => !open && setToConfirm(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Já existe um jogo com este nome</DialogTitle>
          <DialogDescription>
            Há outro jogo chamado “{toConfirm?.match.name}”. Cadastrar mesmo assim?{" "}
            {toConfirm && (
              <Link href={`/admin/jogos/${toConfirm.match.id}`} className="text-primary underline">
                Ver o jogo existente
              </Link>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setToConfirm(null)}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              if (toConfirm) startTransition(() => formAction(toConfirm.formData));
              setToConfirm(null);
            }}
          >
            Cadastrar mesmo assim
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
