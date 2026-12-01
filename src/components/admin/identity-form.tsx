"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { toast } from "sonner";
import { resetIdentity, saveIdentity } from "@/actions/admin/identity";
import { ColorField } from "@/components/admin/color-field";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Field, FieldError } from "@/components/admin/field";
import { IdentityPreview, type PreviewDevice } from "@/components/admin/identity-preview";
import { ImageField } from "@/components/admin/image-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_ACCENT_COLOR, DEFAULT_PRIMARY_COLOR } from "@/lib/colors";
import { MAX_COVER_BYTES } from "@/lib/cover";
import { TOTAL_FILES_MESSAGE, totalFileBytes } from "@/lib/image-input";
import { DEFAULT_SITE_NAME, MAX_SITE_NAME_LENGTH } from "@/lib/site";
import type { EditionDTO, FormState } from "@/lib/types";
import { cn } from "@/lib/utils";

type Settings = {
  siteName: string | null;
  primaryColor: string | null;
  logoUrl: string | null;
};

type Props = { settings: Settings; edition: EditionDTO | null };

const devices: { value: PreviewDevice; label: string }[] = [
  { value: "desktop", label: "Computador" },
  { value: "phone", label: "Celular" },
];

const sectionTitle = "text-[0.8125rem] font-bold tracking-[0.1em] text-primary uppercase";

export function IdentityForm({ settings, edition }: Props) {
  // O Next preserva o estado entre navegações; e o que foi salvo recomeça o formulário.
  const { bfcacheId } = useRouter();
  // Restaurar também descarta o que foi digitado e não salvo.
  const [resets, setResets] = useState(0);
  // Fora de Fields: salvar não volta a prévia para o computador.
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  return (
    <Fields
      key={`${bfcacheId}:${resets}:${JSON.stringify([settings, edition])}`}
      settings={settings}
      edition={edition}
      device={device}
      onDeviceChange={setDevice}
      onReset={() => setResets((count) => count + 1)}
    />
  );
}

function Fields({
  settings,
  edition,
  device,
  onDeviceChange,
  onReset,
}: Props & {
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
  onReset: () => void;
}) {
  const [siteName, setSiteName] = useState(settings.siteName ?? "");
  const [primaryColor, setPrimaryColor] = useState(settings.primaryColor);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [accentColor, setAccentColor] = useState(edition?.accentColor ?? null);
  const [bannerUrl, setBannerUrl] = useState(edition?.bannerUrl ?? null);
  const [sizeError, setSizeError] = useState<string>();
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveIdentity(prev, formData);
      if (result.ok) toast.success(result.message ?? "Salvo.");
      return result;
    },
    {},
  );
  const errors = state.fieldErrors ?? {};

  return (
    <div className="flex flex-wrap items-start gap-6">
      <section
        aria-label="Opções"
        className="min-w-0 flex-[1_1_21rem] rounded-xl bg-card p-4 sm:p-6"
      >
        <form
          className="flex flex-col gap-5"
          // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            if (totalFileBytes(formData) > MAX_COVER_BYTES) {
              setSizeError(TOTAL_FILES_MESSAGE);
              return;
            }
            setSizeError(undefined);
            startTransition(() => formAction(formData));
          }}
        >
          <h2 className={sectionTitle}>Site</h2>
          <Field
            id="site-name"
            label="Título do cabeçalho"
            hint={`Até ${MAX_SITE_NAME_LENGTH} caracteres. Vazio: ${DEFAULT_SITE_NAME}. Também aparece na aba do navegador.`}
            error={errors.siteName}
          >
            <Input
              id="site-name"
              name="siteName"
              value={siteName}
              onChange={(event) => setSiteName(event.target.value)}
              placeholder={DEFAULT_SITE_NAME}
              maxLength={MAX_SITE_NAME_LENGTH}
              className="h-11"
            />
          </Field>

          <ColorField
            id="site-primary-color"
            name="primaryColor"
            label="Cor primária"
            value={settings.primaryColor}
            defaultColor={DEFAULT_PRIMARY_COLOR}
            error={errors.primaryColor}
            onValueChange={setPrimaryColor}
          />

          <ImageField
            name="logo"
            label="Logotipo"
            sizeHint="400×80"
            currentUrl={settings.logoUrl}
            recommendation="Fundo transparente. Substitui o título no cabeçalho."
            previewClassName="h-10 w-auto max-w-50 object-contain"
            error={errors.logo}
            onPreviewChange={setLogoUrl}
          />

          <h2 className={cn(sectionTitle, "border-t pt-5")}>Edição ativa</h2>
          {edition ? (
            <>
              <input type="hidden" name="editionId" value={edition.id} />
              <ColorField
                id="site-edition-color"
                name="accentColor"
                label="Cor da edição"
                value={edition.accentColor}
                defaultColor={DEFAULT_ACCENT_COLOR}
                error={errors.accentColor}
                onValueChange={setAccentColor}
              />
              <ImageField
                name="banner"
                label="Banner"
                sizeHint="1920×480"
                currentUrl={edition.bannerUrl}
                recommendation="Deixe o importante no centro: o celular corta as laterais."
                previewClassName="aspect-[4/1] w-full object-cover"
                error={errors.banner}
                onPreviewChange={setBannerUrl}
              />
            </>
          ) : (
            <p>
              Nenhuma edição ativa.{" "}
              <Link href="/admin" className="underline">
                Crie ou ative uma na Visão geral
              </Link>
              .
            </p>
          )}

          <FieldError message={state.ok ? undefined : state.message} />
          <FieldError message={sizeError} />
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t pt-5">
            <ConfirmAction
              label="Restaurar padrão"
              title="Restaurar o padrão?"
              description="O título, a cor primária, o logotipo e a cor e o banner da edição ativa voltam ao original. Imagens enviadas por upload são apagadas."
              confirmLabel="Restaurar"
              variant="link"
              size="xl"
              triggerClassName="px-1 font-normal text-muted-foreground underline"
              action={async () => {
                const result = await resetIdentity(edition?.id ?? null);
                if (result.ok) {
                  toast.success("Padrão restaurado.");
                  onReset();
                }
                return result;
              }}
            />
            <Button type="submit" size="xl" className="ml-auto px-7 font-black" disabled={pending}>
              {pending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </section>

      <section
        aria-label="Prévia"
        className="flex min-w-0 flex-[999_1_32rem] flex-col gap-3.5 lg:sticky lg:top-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground">Prévia ao vivo</p>
          <div
            role="group"
            aria-label="Tamanho da prévia"
            className="flex rounded-full border bg-card p-1"
          >
            {devices.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={device === option.value}
                onClick={() => onDeviceChange(option.value)}
                className="h-9 cursor-pointer rounded-full px-3.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:font-bold aria-pressed:text-primary-foreground"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <IdentityPreview
          title={siteName.trim() || DEFAULT_SITE_NAME}
          primaryColor={primaryColor}
          logoUrl={logoUrl}
          edition={edition && { ...edition, accentColor, bannerUrl }}
          device={device}
        />
      </section>
    </div>
  );
}
