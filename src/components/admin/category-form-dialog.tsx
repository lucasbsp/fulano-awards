"use client";

import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { deleteCategory, saveCategory } from "@/actions/admin/categories";
import {
  CategoryNominees,
  type Nominee,
} from "@/components/admin/category-nominees";
import { CategoryPreview } from "@/components/admin/category-preview";
import { ColorField } from "@/components/admin/color-field";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Field } from "@/components/admin/field";
import { FormDialog } from "@/components/admin/form-dialog";
import { deletedVotesWarning } from "@/components/admin/format";
import { ImageField } from "@/components/admin/image-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MAX_SLUG_LENGTH, slugify } from "@/lib/slug";

type Category = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  imageUrl: string | null;
  bannerUrl: string | null;
  bannerRepeat: boolean;
  voteCount: number;
  games: Nominee[];
};

type Tab = "data" | "look" | "nominees";

/** Aba de cada campo, na ordem em que aparecem. */
const fieldTabs: [field: string, tab: Tab][] = [
  ["name", "data"],
  ["slug", "data"],
  ["description", "data"],
  ["color", "look"],
  ["image", "look"],
  ["banner", "look"],
];

// A classe `flex` venceria o atributo `hidden` das abas mantidas montadas.
const panelClass = "flex flex-col gap-4 [&[hidden]]:hidden";

type DialogProps = {
  category?: Category;
  /** Posição na lista (nova: a última), para as cores padrão da prévia. */
  tone: number;
};

export function CategoryFormDialog({ category, tone }: DialogProps) {
  return (
    <FormDialog
      triggerLabel={category ? "Editar" : "Nova categoria"}
      triggerAriaLabel={category ? `Editar ${category.name}` : undefined}
      triggerContent={
        category ? undefined : (
          <>
            <PlusIcon aria-hidden />
            Nova categoria
          </>
        )
      }
      triggerVariant={category ? "ghost" : "default"}
      triggerClassName={category ? "text-primary" : undefined}
      title={category ? "Editar categoria" : "Nova categoria"}
      action={saveCategory}
      footerStart={
        category && (
          <ConfirmAction
            label="Excluir categoria"
            title={`Excluir a categoria ${category.name}?`}
            description={`Os jogos continuam cadastrados. ${deletedVotesWarning(category.voteCount)}`}
            confirmLabel="Excluir"
            size="xl"
            triggerClassName="bg-transparent px-1 dark:bg-transparent"
            action={deleteCategory.bind(null, category.id)}
          />
        )
      }
    >
      {(errors) => (
        <CategoryFields category={category} tone={tone} errors={errors} />
      )}
    </FormDialog>
  );
}

function CategoryFields({
  category,
  tone,
  errors,
}: DialogProps & { errors: Record<string, string> }) {
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  // Em categoria nova o slug acompanha o nome até ser editado à mão.
  const [slugEdited, setSlugEdited] = useState(Boolean(category));
  // Fica aqui para não se perder ao alternar as opções do banner.
  const [bannerRepeat, setBannerRepeat] = useState(
    category?.bannerRepeat ?? false,
  );
  const [tab, setTab] = useState<Tab>("data");
  // O que a prévia mostra, atualizado pelos campos.
  const [color, setColor] = useState(category?.color ?? null);
  const [thumb, setThumb] = useState(category?.imageUrl ?? null);
  const [banner, setBanner] = useState(category?.bannerUrl ?? null);

  // Erros novos do servidor: abre a aba do primeiro campo com problema.
  const [seenErrors, setSeenErrors] = useState(errors);
  if (errors !== seenErrors) {
    setSeenErrors(errors);
    const next = fieldTabs.find(([field]) => errors[field])?.[1];
    if (next) setTab(next);
  }

  // A validação do navegador não alcança um campo de aba escondida: abre a aba antes.
  function showInvalidField(event: React.InvalidEvent<HTMLDivElement>) {
    const field = event.target as unknown as HTMLInputElement;
    // Só o primeiro campo inválido escolhe a aba.
    if (field !== field.form?.querySelector("input:invalid, textarea:invalid"))
      return;
    const target = field.closest<HTMLElement>("[data-tab]")?.dataset.tab as
      Tab | undefined;
    if (!target || target === tab) return;
    event.preventDefault();
    flushSync(() => setTab(target));
    requestAnimationFrame(() => field.reportValidity());
  }

  return (
    <div onInvalidCapture={showInvalidField}>
      {category && <input type="hidden" name="id" value={category.id} />}
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        className="gap-5"
      >
        <TabsList
          variant="line"
          aria-label="Seções"
          className="group-data-horizontal/tabs:h-11 max-sm:grid max-sm:w-full max-sm:grid-cols-3"
        >
          <SectionTab value="data">Dados</SectionTab>
          <SectionTab value="look">Aparência</SectionTab>
          {category && (
            <SectionTab value="nominees">
              <span>
                Indicados
                <span className="max-sm:hidden">
                  {" "}
                  ({category.games.length})
                </span>
              </span>
              <span
                aria-label={`${category.games.length} indicados`}
                className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-bold text-muted-foreground sm:hidden"
              >
                {category.games.length}
              </span>
            </SectionTab>
          )}
        </TabsList>

        {/* keepMounted: os campos das outras abas continuam no envio. */}
        <TabsContent
          value="data"
          keepMounted
          data-tab="data"
          className={panelClass}
        >
          <Field id="category-name" label="Nome" error={errors.name}>
            <Input
              id="category-name"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (!slugEdited) setSlug(slugify(event.target.value));
              }}
              maxLength={120}
              required
              className="h-11"
            />
          </Field>
          <Field
            id="category-slug"
            label="Slug"
            hint="Usado no endereço da categoria. Vazio: gerado a partir do nome."
            error={errors.slug}
          >
            <Input
              id="category-slug"
              name="slug"
              value={slug}
              onChange={(event) => {
                setSlug(event.target.value);
                setSlugEdited(event.target.value !== "");
              }}
              maxLength={MAX_SLUG_LENGTH}
              className="h-11"
            />
          </Field>
          <Field
            id="category-description"
            label="Descrição (opcional)"
            error={errors.description}
          >
            <Textarea
              id="category-description"
              name="description"
              defaultValue={category?.description ?? ""}
              maxLength={500}
            />
          </Field>
        </TabsContent>

        <TabsContent
          value="look"
          keepMounted
          data-tab="look"
          className={panelClass}
        >
          <CategoryPreview
            tone={tone}
            color={color}
            name={name}
            imageUrl={thumb}
            bannerUrl={banner}
            art={category}
          />
          <ColorField
            id="category-color"
            name="color"
            label="Cor do bloco"
            value={category?.color ?? null}
            error={errors.color}
            onValueChange={setColor}
          />
          <div className="border-t pt-4">
            <ImageField
              name="image"
              label="Miniatura"
              sizeHint="660×300"
              currentUrl={category?.imageUrl ?? null}
              recommendation="Aparece na miniatura e no carrossel, com um filtro escuro."
              previewClassName="aspect-[11/5] w-full max-w-[330px] object-cover"
              error={errors.image}
              onPreviewChange={setThumb}
            />
          </div>
          <div className="border-t pt-4">
            <ImageField
              name="banner"
              label="Banner de fundo"
              sizeHint="1920×360"
              currentUrl={category?.bannerUrl ?? null}
              recommendation="Fica atrás da caixa da categoria, que cobre o centro: deixe o importante nas bordas e no topo."
              previewClassName="aspect-[16/3] w-full object-cover"
              error={errors.banner}
              onPreviewChange={setBanner}
            >
              <Label className="min-h-11 leading-snug">
                <Checkbox
                  checked={bannerRepeat}
                  onCheckedChange={setBannerRepeat}
                />
                Repetir a imagem quando a categoria for expandida
              </Label>
              {bannerRepeat && (
                <input type="hidden" name="bannerRepeat" value="on" />
              )}
            </ImageField>
          </div>
        </TabsContent>

        {category && (
          <TabsContent value="nominees">
            <CategoryNominees
              categoryId={category.id}
              categoryName={category.name}
              games={category.games}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function SectionTab({
  value,
  children,
}: {
  value: Tab;
  children: React.ReactNode;
}) {
  return (
    <TabsTrigger
      value={value}
      className="px-1.5 after:bg-primary max-sm:h-11 max-sm:gap-2 max-sm:text-sm max-sm:after:bottom-0 max-sm:after:h-[3px] sm:px-3.5 data-active:font-bold data-active:text-primary dark:data-active:text-primary"
    >
      {children}
    </TabsTrigger>
  );
}
