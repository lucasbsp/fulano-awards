"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { saveAbout } from "@/actions/admin/about";
import { AboutPreview } from "@/components/admin/about-preview";
import { Field, FieldError } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_WORK_BUTTON_LABEL,
  MAX_ABOUT_BIO_LENGTH,
  MAX_ABOUT_BUTTON_LABEL_LENGTH,
  MAX_ABOUT_LINKS,
  MAX_ABOUT_NAME_LENGTH,
  MAX_ABOUT_TAGLINE_LENGTH,
  MAX_ABOUT_URL_LENGTH,
  MAX_ABOUT_WORKS,
  MAX_ABOUT_WORK_DESCRIPTION_LENGTH,
  MAX_ABOUT_WORK_TITLE_LENGTH,
  workImageField,
} from "@/lib/about";
import { MAX_COVER_BYTES } from "@/lib/cover";
import { filesError } from "@/lib/image-input";
import type { AboutSettingsDTO, FormState } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = { settings: AboutSettingsDTO; siteName: string };

type LinkItem = { key: string; label: string; url: string };
type WorkItem = {
  key: string;
  /** Posição na lista gravada (para manter a capa atual); `null` = item novo. */
  prevIndex: number | null;
  title: string;
  description: string;
  imageUrl: string | null;
  url: string;
  buttonLabel: string;
};

const sectionTitle = "text-[0.8125rem] font-bold tracking-[0.1em] text-primary uppercase";
const radioCard =
  "flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 rounded-lg border bg-background px-3.5 py-2 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50";
const placementCard =
  "flex flex-1 cursor-pointer flex-col gap-2.5 rounded-lg border bg-background p-3 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-bold has-focus-visible:ring-3 has-focus-visible:ring-ring/50";
const itemBox ="flex flex-col gap-4 rounded-lg border bg-background p-3.5 sm:p-4";

/** Desenho simplificado da home (banner, Sobre e aviso) para ver o que cada opção faz. */
function PlacementPreview({ kind }: { kind: "card" | "strip" }) {
  return (
    <span
      aria-hidden
      className="flex h-28 w-full flex-col overflow-hidden rounded-md border bg-background"
    >
      <span className="h-7 shrink-0 bg-primary" />
      {kind === "card" ? (
        <span className="mx-2 mt-2 flex items-center gap-2 rounded border bg-card p-1.5">
          <span className="size-7 shrink-0 rounded-full bg-primary" />
          <span className="flex flex-1 flex-col gap-1">
            <span className="h-1.5 w-2/3 rounded-full bg-foreground/70" />
            <span className="h-1 w-full rounded-full bg-muted-foreground/50" />
          </span>
          <span className="h-3.5 w-9 shrink-0 rounded-sm bg-primary" />
        </span>
      ) : (
        <span className="flex items-center justify-center gap-1.5 border-b bg-card py-1.5">
          <span className="size-3 rounded-full bg-primary" />
          <span className="h-1 w-20 rounded-full bg-muted-foreground/60" />
        </span>
      )}
      <span className="mx-3 mt-2 h-5 rounded border-2 border-primary/70" />
    </span>
  );
}

// Chaves estáveis dos itens: os da lista gravada são s0, s1...; os novos, n0, n1...
let addedItems = 0;
const newKey = () => `n${addedItems++}`;

export function AboutForm({ settings, siteName }: Props) {
  // O Next preserva o estado entre navegações; e o que foi salvo recomeça o formulário.
  const { bfcacheId } = useRouter();
  return (
    <Fields
      key={`${bfcacheId}:${JSON.stringify(settings)}`}
      settings={settings}
      siteName={siteName}
    />
  );
}

function Fields({ settings, siteName }: Props) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [placement, setPlacement] = useState(settings.placement);
  const [displayName, setDisplayName] = useState(settings.displayName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [avatarShape, setAvatarShape] = useState(settings.avatarShape);
  const [bio, setBio] = useState(settings.bio ?? "");
  const [buttonLabel, setButtonLabel] = useState(settings.primaryButton?.label ?? "");
  const [buttonUrl, setButtonUrl] = useState(settings.primaryButton?.url ?? "");
  const [links, setLinks] = useState<LinkItem[]>(() =>
    settings.links.map((link, index) => ({ ...link, key: `s${index}` })),
  );
  const [works, setWorks] = useState<WorkItem[]>(() =>
    settings.works.map((work, index) => ({ ...work, key: `s${index}`, prevIndex: index })),
  );
  const [announcement, setAnnouncement] = useState("");
  const [sizeError, setSizeError] = useState<string>();
  // Imagens escolhidas agora (link ou arquivo local), só para a pré-visualização.
  const [avatarPreview, setAvatarPreview] = useState<string | null>(settings.avatarUrl);
  const [coverPreviews, setCoverPreviews] = useState<Record<string, string | null>>({});

  const previewAbout: AboutSettingsDTO = {
    enabled,
    placement,
    displayName: displayName.trim(),
    tagline: tagline.trim(),
    avatarUrl: avatarPreview,
    avatarShape,
    bio: bio.trim() || null,
    primaryButton:
      buttonLabel.trim() && buttonUrl.trim()
        ? { label: buttonLabel.trim(), url: buttonUrl.trim() }
        : null,
    links: links
      .filter((link) => link.label.trim() && link.url.trim())
      .map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
    works: works
      .filter((work) => work.title.trim())
      .map((work) => ({
        title: work.title.trim(),
        description: work.description.trim(),
        imageUrl: coverPreviews[work.key] ?? null,
        url: work.url.trim(),
        buttonLabel: work.buttonLabel.trim() || DEFAULT_WORK_BUTTON_LABEL,
      })),
  };

  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveAbout(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Salvo.");
      } else {
        // O campo vermelho pode estar fora da tela: o aviso diz o que corrigir.
        const messages = Object.values(result.fieldErrors ?? {});
        const text = result.message ?? messages[0];
        if (text) {
          toast.error(messages.length > 1 ? `${text} (e mais ${messages.length - 1})` : text);
        }
      }
      return result;
    },
    {},
  );

  // Depois de um envio com erro, leva até o primeiro campo vermelho (pode estar fora da tela).
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.fieldErrors) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  // Erro de um campo some assim que a pessoa mexe nele (até o próximo envio).
  const [cleared, setCleared] = useState<{
    state: FormState;
    keys: string[];
    prefixes: string[];
  }>({ state, keys: [], prefixes: [] });
  const current = cleared.state === state ? cleared : { state, keys: [], prefixes: [] };
  const errors = Object.fromEntries(
    Object.entries(state.fieldErrors ?? {}).filter(
      ([key]) => !current.keys.includes(key) && !current.prefixes.some((p) => key.startsWith(p)),
    ),
  );
  function clear(keys: string[], prefixes: string[] = []) {
    setCleared({
      state,
      keys: [...current.keys, ...keys],
      prefixes: [...current.prefixes, ...prefixes],
    });
  }

  /** Chave do erro de um campo de texto, a partir do `id` do controle. */
  function errorKeysOf(id: string): string[] {
    const fixed: Record<string, string[]> = {
      "about-name": ["displayName"],
      "about-tagline": ["tagline"],
      "about-bio": ["bio"],
      // Os dois campos do botão se validam juntos.
      "about-button-label": ["primaryButtonLabel", "primaryButtonUrl"],
      "about-button-url": ["primaryButtonLabel", "primaryButtonUrl"],
    };
    if (id in fixed) return fixed[id];
    const link = /^about-link-(.+)-(label|url)$/.exec(id);
    if (link) {
      const index = links.findIndex((item) => item.key === link[1]);
      return index < 0 ? [] : [`links.${index}.${link[2]}`];
    }
    const work = /^about-work-(.+)-(title|description|url|button)$/.exec(id);
    if (work) {
      const index = works.findIndex((item) => item.key === work[1]);
      const field = work[2] === "button" ? "buttonLabel" : work[2];
      return index < 0 ? [] : [`works.${index}.${field}`];
    }
    return [];
  }

  function move<T>(
    list: T[],
    set: (next: T[]) => void,
    index: number,
    delta: -1 | 1,
    noun: string,
  ) {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    set(next);
    // Os erros de lista usam a posição do item, que acabou de mudar.
    clear([], [noun === "Link" ? "links." : "works."]);
    setAnnouncement(`${noun} movido para a posição ${target + 1} de ${list.length}.`);
  }

  function patch<T extends { key: string }>(
    set: React.Dispatch<React.SetStateAction<T[]>>,
    key: string,
    values: Partial<T>,
  ) {
    set((list) => list.map((item) => (item.key === key ? { ...item, ...values } : item)));
  }

  return (
    <section aria-label="Opções" className="min-w-0 rounded-xl bg-card p-4 sm:p-6">
      <form
        ref={formRef}
        className="flex flex-col gap-5"
        // Quem valida é o servidor, com a mensagem junto do campo.
        noValidate
        onInput={(event) => {
          const keys = errorKeysOf((event.target as HTMLElement).id);
          if (keys.length > 0) clear(keys);
        }}
        // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          const tooBig = filesError(formData, MAX_COVER_BYTES);
          if (tooBig) {
            setSizeError(tooBig);
            toast.error(tooBig);
            return;
          }
          setSizeError(undefined);
          formData.set(
            "payload",
            JSON.stringify({
              enabled,
              placement,
              displayName,
              tagline,
              avatarShape,
              bio,
              primaryButtonLabel: buttonLabel,
              primaryButtonUrl: buttonUrl,
              links: links.map(({ label, url }) => ({ label, url })),
              works: works.map(({ key, prevIndex, title, description, url, buttonLabel }) => ({
                key,
                prevIndex,
                title,
                description,
                url,
                buttonLabel,
              })),
            }),
          );
          startTransition(() => formAction(formData));
        }}
      >
        <h2 className={sectionTitle}>Exibição</h2>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <span id="about-enabled-label" className="font-bold">
              Habilitar a área Sobre
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-labelledby="about-enabled-label"
              aria-describedby="about-enabled-hint"
              onClick={() => {
                setEnabled((value) => !value);
                // "Informe o nome para habilitar" deixa de valer ao mudar a chave.
                clear(["enabled", "displayName"]);
              }}
              className="relative h-11 w-14 shrink-0 cursor-pointer rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-full border transition-colors",
                  enabled ? "border-primary bg-primary" : "bg-muted",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute top-1/2 left-1 size-5 -translate-y-1/2 rounded-full bg-background shadow transition-transform",
                  enabled && "translate-x-6",
                )}
              />
            </button>
          </div>
          <p
            id="about-enabled-hint"
            className="text-xs text-muted-foreground max-sm:text-[0.8125rem] max-sm:leading-relaxed"
          >
            Enquanto estiver desabilitada, o site fica como está. Para aparecer, a área precisa
            estar habilitada e ter um nome.
          </p>
          <FieldError message={errors.enabled} />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-bold">Onde mostrar na página inicial</legend>
          <div className="flex gap-2.5 max-sm:flex-col">
            <label className={placementCard}>
              <PlacementPreview kind="card" />
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="placement-choice"
                  checked={placement === "card"}
                  onChange={() => {
                    setPlacement("card");
                    clear(["placement"]);
                  }}
                  className="size-4 accent-primary"
                />
                Cartão completo (abaixo do banner)
              </span>
            </label>
            <label className={placementCard}>
              <PlacementPreview kind="strip" />
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="placement-choice"
                  checked={placement === "strip"}
                  onChange={() => {
                    setPlacement("strip");
                    clear(["placement"]);
                  }}
                  className="size-4 accent-primary"
                />
                Faixa fina
              </span>
            </label>
          </div>
          <FieldError message={errors.placement} />
        </fieldset>

        <h2 className={cn(sectionTitle, "mt-2")}>Perfil</h2>
        <Field
          id="about-name"
          label="Nome"
          hint={`Uma pessoa, marca ou canal. Até ${MAX_ABOUT_NAME_LENGTH} caracteres.`}
          error={errors.displayName}
        >
          <Input
            id="about-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={MAX_ABOUT_NAME_LENGTH}
            aria-invalid={errors.displayName ? true : undefined}
            className="h-11"
          />
        </Field>
        <Field
          id="about-tagline"
          label="Frase curta"
          hint={`Opcional. Até ${MAX_ABOUT_TAGLINE_LENGTH} caracteres.`}
          error={errors.tagline}
        >
          <Input
            id="about-tagline"
            value={tagline}
            onChange={(event) => setTagline(event.target.value)}
            maxLength={MAX_ABOUT_TAGLINE_LENGTH}
            aria-invalid={errors.tagline ? true : undefined}
            className="h-11"
          />
        </Field>

        <ImageField
          name="avatar"
          label="Foto ou logotipo"
          sizeHint="400×400"
          currentUrl={settings.avatarUrl}
          recommendation="Imagem quadrada, com o rosto ou a marca no centro."
          previewClassName={cn(
            "size-20 object-cover",
            avatarShape === "round" ? "rounded-full" : "rounded-md",
          )}
          error={errors.avatar}
          onPreviewChange={setAvatarPreview}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-bold">Formato da foto</legend>
          <div className="flex gap-2.5 max-sm:flex-col">
            {(
              [
                ["round", "Redonda"],
                ["square", "Quadrada"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className={radioCard}>
                <input
                  type="radio"
                  name="avatar-shape-choice"
                  checked={avatarShape === value}
                  onChange={() => {
                    setAvatarShape(value);
                    clear(["avatarShape"]);
                  }}
                  className="size-4 accent-primary"
                />
                <span
                  aria-hidden
                  className={cn(
                    "size-6 shrink-0 bg-primary",
                    value === "round" ? "rounded-full" : "rounded-md",
                  )}
                />
                {label}
              </label>
            ))}
          </div>
          <FieldError message={errors.avatarShape} />
        </fieldset>

        <Field
          id="about-bio"
          label="Bio"
          hint={`Opcional. Comece a linha com "## " para um subtítulo e com "- " para um item de lista. Deixe uma linha em branco entre os blocos. Até ${MAX_ABOUT_BIO_LENGTH.toLocaleString("pt-BR")} caracteres.`}
          error={errors.bio}
        >
          <Textarea
            id="about-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={MAX_ABOUT_BIO_LENGTH}
            aria-invalid={errors.bio ? true : undefined}
            className="max-h-[60vh] min-h-40"
          />
        </Field>

        <h2 className={cn(sectionTitle, "mt-2")}>Botão principal</h2>
        <p className="-mt-3 text-xs text-muted-foreground max-sm:text-[0.8125rem]">
          Opcional. Preencha o texto e o endereço, ou deixe os dois vazios.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="about-button-label"
            label="Texto do botão"
            hint='Por exemplo: "Assistir no YouTube".'
            error={errors.primaryButtonLabel}
          >
            <Input
              id="about-button-label"
              value={buttonLabel}
              onChange={(event) => setButtonLabel(event.target.value)}
              maxLength={MAX_ABOUT_BUTTON_LABEL_LENGTH}
              aria-invalid={errors.primaryButtonLabel ? true : undefined}
              className="h-11"
            />
          </Field>
          <Field
            id="about-button-url"
            label="Endereço do botão"
            error={errors.primaryButtonUrl}
          >
            <Input
              id="about-button-url"
              type="url"
              inputMode="url"
              value={buttonUrl}
              onChange={(event) => setButtonUrl(event.target.value)}
              placeholder="https://..."
              maxLength={MAX_ABOUT_URL_LENGTH}
              aria-invalid={errors.primaryButtonUrl ? true : undefined}
              className="h-11"
            />
          </Field>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-3">
          <h2 className={sectionTitle}>Onde encontrar</h2>
          <p className="text-sm text-muted-foreground">
            {links.length} de {MAX_ABOUT_LINKS}
          </p>
        </div>
        <FieldError message={errors.links} />
        <ul className="flex flex-col gap-3">
          {links.map((link, index) => (
            <li key={link.key} className={itemBox}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id={`about-link-${link.key}-label`}
                  label={`Texto do link ${index + 1}`}
                  error={errors[`links.${index}.label`]}
                >
                  <Input
                    id={`about-link-${link.key}-label`}
                    value={link.label}
                    onChange={(event) => patch(setLinks, link.key, { label: event.target.value })}
                    placeholder="YouTube"
                    maxLength={MAX_ABOUT_BUTTON_LABEL_LENGTH}
                    aria-invalid={errors[`links.${index}.label`] ? true : undefined}
                    className="h-11"
                  />
                </Field>
                <Field
                  id={`about-link-${link.key}-url`}
                  label={`Endereço do link ${index + 1}`}
                  error={errors[`links.${index}.url`]}
                >
                  <Input
                    id={`about-link-${link.key}-url`}
                    type="url"
                    inputMode="url"
                    value={link.url}
                    onChange={(event) => patch(setLinks, link.key, { url: event.target.value })}
                    placeholder="https://..."
                    maxLength={MAX_ABOUT_URL_LENGTH}
                    aria-invalid={errors[`links.${index}.url`] ? true : undefined}
                    className="h-11"
                  />
                </Field>
              </div>
              <ItemActions
                noun={`link ${index + 1}`}
                index={index}
                count={links.length}
                onMove={(delta) => move(links, setLinks, index, delta, "Link")}
                onRemove={() => {
                  setLinks((list) => list.filter((item) => item.key !== link.key));
                  clear(["links"], ["links."]);
                  setAnnouncement(`Link ${index + 1} removido.`);
                }}
              />
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="self-start"
          disabled={links.length >= MAX_ABOUT_LINKS}
          onClick={() => setLinks((list) => [...list, { key: newKey(), label: "", url: "" }])}
        >
          <PlusIcon aria-hidden />
          Adicionar link
        </Button>

        <div className="mt-2 flex items-baseline justify-between gap-3">
          <h2 className={sectionTitle}>Trabalhos em destaque</h2>
          <p className="text-sm text-muted-foreground">
            {works.length} de {MAX_ABOUT_WORKS}
          </p>
        </div>
        <FieldError message={errors.works} />
        <ul className="flex flex-col gap-3">
          {works.map((work, index) => {
            const id = `about-work-${work.key}`;
            return (
              <li key={work.key} className={itemBox}>
                <ImageField
                  name={workImageField(work.key)}
                  label={`Capa do destaque ${index + 1}`}
                  sizeHint="640×360"
                  currentUrl={work.imageUrl}
                  recommendation="Opcional. Imagem na horizontal."
                  previewClassName="h-24 w-auto max-w-full object-cover"
                  error={errors[`works.${index}.image`]}
                  onPreviewChange={(src) =>
                    setCoverPreviews((previews) =>
                      previews[work.key] === src ? previews : { ...previews, [work.key]: src },
                    )
                  }
                />
                <Field
                  id={`${id}-title`}
                  label={`Título do destaque ${index + 1}`}
                  error={errors[`works.${index}.title`]}
                >
                  <Input
                    id={`${id}-title`}
                    value={work.title}
                    onChange={(event) => patch(setWorks, work.key, { title: event.target.value })}
                    maxLength={MAX_ABOUT_WORK_TITLE_LENGTH}
                    aria-invalid={errors[`works.${index}.title`] ? true : undefined}
                    className="h-11"
                  />
                </Field>
                <Field
                  id={`${id}-description`}
                  label={`Descrição do destaque ${index + 1}`}
                  hint={`Opcional. Até ${MAX_ABOUT_WORK_DESCRIPTION_LENGTH} caracteres.`}
                  error={errors[`works.${index}.description`]}
                >
                  <Input
                    id={`${id}-description`}
                    value={work.description}
                    onChange={(event) =>
                      patch(setWorks, work.key, { description: event.target.value })
                    }
                    maxLength={MAX_ABOUT_WORK_DESCRIPTION_LENGTH}
                    aria-invalid={errors[`works.${index}.description`] ? true : undefined}
                    className="h-11"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id={`${id}-url`}
                    label={`Endereço do destaque ${index + 1}`}
                    error={errors[`works.${index}.url`]}
                  >
                    <Input
                      id={`${id}-url`}
                      type="url"
                      inputMode="url"
                      value={work.url}
                      onChange={(event) => patch(setWorks, work.key, { url: event.target.value })}
                      placeholder="https://..."
                      maxLength={MAX_ABOUT_URL_LENGTH}
                      aria-invalid={errors[`works.${index}.url`] ? true : undefined}
                      className="h-11"
                    />
                  </Field>
                  <Field
                    id={`${id}-button`}
                    label={`Texto do botão do destaque ${index + 1}`}
                    hint={`Vazio: ${DEFAULT_WORK_BUTTON_LABEL}.`}
                    error={errors[`works.${index}.buttonLabel`]}
                  >
                    <Input
                      id={`${id}-button`}
                      value={work.buttonLabel}
                      onChange={(event) =>
                        patch(setWorks, work.key, { buttonLabel: event.target.value })
                      }
                      placeholder={DEFAULT_WORK_BUTTON_LABEL}
                      maxLength={MAX_ABOUT_BUTTON_LABEL_LENGTH}
                      aria-invalid={errors[`works.${index}.buttonLabel`] ? true : undefined}
                      className="h-11"
                    />
                  </Field>
                </div>
                <ItemActions
                  noun={`destaque ${index + 1}`}
                  index={index}
                  count={works.length}
                  onMove={(delta) => move(works, setWorks, index, delta, "Destaque")}
                  onRemove={() => {
                    setWorks((list) => list.filter((item) => item.key !== work.key));
                    clear(["works"], ["works."]);
                    setAnnouncement(`Destaque ${index + 1} removido.`);
                  }}
                />
              </li>
            );
          })}
        </ul>
        <Button
          type="button"
          variant="outline"
          size="xl"
          className="self-start"
          disabled={works.length >= MAX_ABOUT_WORKS}
          onClick={() =>
            setWorks((list) => [
              ...list,
              {
                key: newKey(),
                prevIndex: null,
                title: "",
                description: "",
                imageUrl: null,
                url: "",
                buttonLabel: "",
              },
            ])
          }
        >
          <PlusIcon aria-hidden />
          Adicionar destaque
        </Button>

        <AboutPreview about={previewAbout} siteName={siteName} />

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
        <FieldError message={errors.form} />
        <FieldError message={state.ok ? undefined : state.message} />
        <FieldError message={sizeError} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t pt-5">
          <Link href="/sobre" className="flex min-h-11 items-center text-primary underline">
            Ver a página Sobre
          </Link>
          <p className="text-xs text-muted-foreground max-sm:text-[0.8125rem]">
            Só funciona com a área habilitada e salva.
          </p>
          <Button type="submit" size="xl" className="ml-auto px-7 font-black" disabled={pending}>
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Subir, descer e remover um item de lista (alvos de 44 px). */
function ItemActions({
  noun,
  index,
  count,
  onMove,
  onRemove,
}: {
  noun: string;
  index: number;
  count: number;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon-xl"
        aria-label={`Subir ${noun}`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUpIcon aria-hidden />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon-xl"
        aria-label={`Descer ${noun}`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDownIcon aria-hidden />
      </Button>
      <Button
        type="button"
        variant="destructive"
        size="xl"
        className="ml-auto"
        aria-label={`Remover ${noun}`}
        onClick={onRemove}
      >
        <Trash2Icon aria-hidden />
        Remover
      </Button>
    </div>
  );
}
