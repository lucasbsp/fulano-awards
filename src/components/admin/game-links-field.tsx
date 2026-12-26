"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { lookupGameLink } from "@/actions/admin/games";
import { FieldError } from "@/components/admin/field";
import {
  addLink,
  canAddLink,
  currentLookup,
  failedEntry,
  initLinks,
  type LinkNotice,
  linkErrorKey,
  linkInfo,
  type LinksState,
  type LookupMap,
  MAX_LINKS,
  noticeForLookup,
  primaryIndex,
  removeLink,
  setLinkUrl,
  setPrimaryLink,
} from "@/components/admin/game-links-logic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Estado da lista de links e das buscas. A busca é só uma sugestão: qualquer falha
 * (rede, loja que mudou, action que lançou) vira um aviso e nada trava.
 */
export function useGameLinks(initialUrls: string[], excludeGameId?: number) {
  const [state, setState] = useState<LinksState>(() => initLinks(initialUrls));
  const [lookups, setLookups] = useState<LookupMap>({});
  // Resposta de busca antiga (o link mudou ou a linha saiu no meio) é ignorada.
  const latest = useRef<Record<number, number>>({});
  const counter = useRef(0);

  function setUrl(key: number, url: string) {
    setState((current) => setLinkUrl(current, key, url));
  }

  function add() {
    setState((current) => addLink(current));
  }

  function remove(key: number) {
    delete latest.current[key];
    setLookups((current) => ({ ...current, [key]: undefined }));
    setState((current) => removeLink(current, key));
  }

  function setPrimary(key: number) {
    setState((current) => setPrimaryLink(current, key));
  }

  async function search(key: number) {
    const row = state.rows.find((item) => item.key === key);
    const url = row?.url.trim() ?? "";
    if (!url) return;
    const token = ++counter.current;
    latest.current[key] = token;
    setLookups((current) => ({ ...current, [key]: { url, status: "loading" } }));
    let entry;
    try {
      const result = await lookupGameLink(url, excludeGameId);
      entry = result.ok
        ? ({ url, status: "done", dto: result.data } as const)
        : failedEntry(url, null, result.message);
    } catch {
      entry = failedEntry(url, linkInfo(url).store);
    }
    if (latest.current[key] !== token) return;
    setLookups((current) => ({ ...current, [key]: entry }));
  }

  return { state, lookups, setUrl, add, remove, setPrimary, search };
}

export type GameLinks = ReturnType<typeof useGameLinks>;

type Props = {
  links: GameLinks;
  /** Erros do servidor por chave (`link-<posição>` e `links`). */
  errors: Record<string, string | undefined>;
  /** Chamada quando a pessoa mexe nos links (para limpar erros). */
  onEdit?: () => void;
};

const noticeTone: Record<LinkNotice["tone"], string> = {
  ok: "text-emerald-400",
  info: "text-muted-foreground",
  warn: "rounded-md border border-primary/60 bg-primary/10 px-2.5 py-2 text-foreground",
};

export function GameLinksField({ links, errors, onEdit }: Props) {
  const { state, lookups } = links;
  const showPrimary = state.rows.length >= 2;
  const selectedIndex = primaryIndex(state);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-bold">Links das lojas (opcional)</legend>
      <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed">
        Cole o link da loja e o nome e a capa podem ser lidos sozinhos. Se não der certo, é só
        preencher à mão.
      </p>
      {!showPrimary && <input type="hidden" name="primaryLink" value={0} />}

      {state.rows.map((row, index) => {
        const info = linkInfo(row.url);
        const entry = currentLookup(row, lookups);
        const loading = entry?.status === "loading";
        const lookupNotice = entry ? noticeForLookup(entry) : null;
        const serverError = errors[linkErrorKey(index)];
        const inputId = `game-link-${row.key}`;
        const noticeId = `${inputId}-notice`;
        const duplicate = lookupNotice?.duplicate ?? null;
        const sameName = lookupNotice?.sameName ?? null;
        const text =
          lookupNotice && lookupNotice.text
            ? lookupNotice
            : !lookupNotice && info.staticNotice
              ? ({ tone: "info", text: info.staticNotice } as const)
              : null;

        return (
          <div key={row.key} className="relative flex flex-col gap-2 rounded-lg border bg-background/40 p-3">
            <div className="flex gap-2 max-sm:flex-col max-sm:items-start sm:items-center">
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold max-sm:my-2",
                  info.badge.known
                    ? "bg-secondary text-secondary-foreground"
                    : "border border-dashed border-muted-foreground/60 text-muted-foreground",
                )}
              >
                {info.badge.label}
              </span>
              <Label htmlFor={inputId} className="sr-only">
                Link {index + 1}
              </Label>
              {/* Sem validação do navegador: quem valida é o servidor, com a mensagem junto da linha. */}
              <Input
                id={inputId}
                name="linkUrl"
                type="text"
                inputMode="url"
                autoComplete="off"
                placeholder="https://..."
                maxLength={500}
                value={row.url}
                aria-invalid={serverError || duplicate ? true : undefined}
                aria-describedby={noticeId}
                onChange={(event) => {
                  links.setUrl(row.key, event.target.value);
                  onEdit?.();
                }}
                className="min-w-0 max-sm:h-11 max-sm:w-full sm:flex-1"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {showPrimary && (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:min-h-8">
                  <input
                    type="radio"
                    name="primaryLink"
                    value={index}
                    checked={selectedIndex === index}
                    onChange={() => links.setPrimary(row.key)}
                    className="size-4 shrink-0 accent-primary"
                  />
                  Principal
                </label>
              )}
              <Button
                type="button"
                variant="outline"
                className="max-sm:order-first max-sm:min-h-11 max-sm:w-full"
                disabled={!info.canLookup || loading}
                onClick={() => void links.search(row.key)}
              >
                {loading ? "Buscando..." : "Buscar dados"}
              </Button>
              {/* Uma linha só e vazia não tem o que remover. */}
              {(state.rows.length > 1 || row.url !== "") && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground max-sm:absolute max-sm:top-3 max-sm:right-3 max-sm:min-h-11"
                  aria-label={`Remover o link ${index + 1}`}
                  onClick={() => {
                    links.remove(row.key);
                    onEdit?.();
                  }}
                >
                  Remover
                </Button>
              )}
            </div>

            <div id={noticeId} role="status" aria-live="polite" className="flex flex-col gap-1 text-sm">
              {text && <p className={noticeTone[text.tone]}>{text.text}</p>}
              {duplicate && (
                <p role="alert" className="flex flex-wrap items-center gap-x-3 text-destructive">
                  Este link já está no jogo &ldquo;{duplicate.name}&rdquo;.
                  <Link
                    href={`/admin/jogos/${duplicate.id}`}
                    className="flex min-h-11 items-center text-primary underline sm:min-h-8"
                  >
                    Editar {duplicate.name}
                  </Link>
                </p>
              )}
              {sameName && !duplicate && (
                <p className="text-muted-foreground">
                  Já existe um jogo com este nome:{" "}
                  <Link href={`/admin/jogos/${sameName.id}`} className="text-primary underline">
                    {sameName.name}
                  </Link>
                </p>
              )}
            </div>
            <FieldError message={serverError} />
          </div>
        );
      })}

      <FieldError message={errors.links} />
      <Button
        type="button"
        variant="outline"
        className="border-dashed max-sm:min-h-11 max-sm:w-full sm:self-start"
        disabled={!canAddLink(state)}
        onClick={() => {
          links.add();
          onEdit?.();
        }}
      >
        + Adicionar link (até {MAX_LINKS})
      </Button>
    </fieldset>
  );
}
