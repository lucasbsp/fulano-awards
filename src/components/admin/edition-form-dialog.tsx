"use client";

import { PlusIcon } from "lucide-react";
import { createEdition, updateEdition } from "@/actions/admin/editions";
import { ColorField } from "@/components/admin/color-field";
import { Field } from "@/components/admin/field";
import { FormDialog } from "@/components/admin/form-dialog";
import { ImageField } from "@/components/admin/image-field";
import { Input } from "@/components/ui/input";
import { DEFAULT_ACCENT_COLOR } from "@/lib/colors";

export function EditionFormDialog({
  edition,
}: {
  edition?: {
    id: number;
    name: string;
    year: number;
    accentColor: string | null;
    bannerUrl: string | null;
  };
}) {
  return (
    <FormDialog
      triggerLabel={edition ? "Editar" : "Nova edição"}
      triggerAriaLabel={edition ? `Editar ${edition.name}` : undefined}
      triggerContent={
        edition ? undefined : (
          <>
            <PlusIcon aria-hidden />
            Nova edição
          </>
        )
      }
      triggerVariant={edition ? "ghost" : "default"}
      triggerClassName={edition ? "text-primary" : undefined}
      title={edition ? "Editar edição" : "Nova edição"}
      action={edition ? updateEdition : createEdition}
    >
      {(errors) => (
        <>
          {edition && <input type="hidden" name="id" value={edition.id} />}
          <Field id="edition-name" label="Nome" error={errors.name}>
            <Input
              id="edition-name"
              name="name"
              defaultValue={edition?.name}
              maxLength={120}
              required
              className="h-11"
            />
          </Field>
          <Field id="edition-year" label="Ano" error={errors.year}>
            <Input
              id="edition-year"
              name="year"
              type="number"
              min={2000}
              max={2100}
              defaultValue={edition?.year}
              required
              className="h-11"
            />
          </Field>
          <ColorField
            id="edition-color"
            name="accentColor"
            label="Cor da edição"
            value={edition?.accentColor ?? null}
            defaultColor={DEFAULT_ACCENT_COLOR}
            error={errors.accentColor}
          />
          <ImageField
            name="banner"
            label="Banner"
            sizeHint="1920×480"
            currentUrl={edition?.bannerUrl ?? null}
            recommendation="Deixe o importante no centro: o celular corta as laterais."
            previewClassName="aspect-[4/1] w-full object-cover"
            error={errors.banner}
          />
        </>
      )}
    </FormDialog>
  );
}
