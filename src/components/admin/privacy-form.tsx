"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { toast } from "sonner";
import { resetPrivacyText, savePrivacy } from "@/actions/admin/privacy";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Field, FieldError } from "@/components/admin/field";
import { toastFormError, useClearableErrors } from "@/components/admin/form-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_PRIVACY_TEXT, MAX_PRIVACY_TEXT_LENGTH, normalizePrivacyText } from "@/lib/privacy";
import type { FormState } from "@/lib/types";

type Props = { settings: { contactEmail: string | null; body: string | null } };

export function PrivacyForm({ settings }: Props) {
  // O Next preserva o estado entre navegações; e o que foi salvo recomeça o formulário.
  const { bfcacheId } = useRouter();
  return <Fields key={`${bfcacheId}:${JSON.stringify(settings)}`} settings={settings} />;
}

function Fields({ settings }: Props) {
  const [contactEmail, setContactEmail] = useState(settings.contactEmail ?? "");
  const [body, setBody] = useState(settings.body ?? DEFAULT_PRIVACY_TEXT);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await savePrivacy(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Salvo.");
        // Mostra como ficou gravado, mesmo quando o valor no banco não mudou.
        setContactEmail(String(formData.get("contactEmail")).trim().toLowerCase());
        setBody(normalizePrivacyText(String(formData.get("body"))) || DEFAULT_PRIVACY_TEXT);
      } else {
        toastFormError(result);
      }
      return result;
    },
    {},
  );
  const { errors, clear } = useClearableErrors(state);

  return (
    <section aria-label="Opções" className="min-w-0 rounded-xl bg-card p-4 sm:p-6">
      <form
        className="flex flex-col gap-5"
        // Quem valida é o servidor, com a mensagem junto do campo.
        noValidate
        // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
      >
        <Field
          id="privacy-email"
          label="E-mail de contato"
          hint="Aparece publicamente na página de privacidade."
          error={errors.contactEmail}
        >
          <Input
            id="privacy-email"
            name="contactEmail"
            type="email"
            value={contactEmail}
            onChange={(event) => {
              setContactEmail(event.target.value);
              clear("contactEmail");
            }}
            placeholder="contato@exemplo.com"
            maxLength={254}
            aria-invalid={errors.contactEmail ? true : undefined}
            className="h-11"
          />
        </Field>

        <Field
          id="privacy-body"
          label="Texto da política"
          hint={`Comece a linha com "## " para um subtítulo e com "- " para um item de lista. Deixe uma linha em branco entre os blocos. Até ${MAX_PRIVACY_TEXT_LENGTH.toLocaleString("pt-BR")} caracteres. O contato é acrescentado no fim da página.`}
          error={errors.body}
        >
          <Textarea
            id="privacy-body"
            name="body"
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              clear("body");
            }}
            maxLength={MAX_PRIVACY_TEXT_LENGTH}
            aria-invalid={errors.body ? true : undefined}
            className="max-h-[70vh] min-h-96"
          />
        </Field>

        <FieldError message={state.ok ? undefined : state.message} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t pt-5">
          <ConfirmAction
            label="Restaurar texto padrão"
            title="Restaurar o texto padrão?"
            description="O texto da política volta ao original e o que foi escrito é apagado. O e-mail de contato não muda."
            confirmLabel="Restaurar"
            variant="link"
            size="xl"
            triggerClassName="px-1 font-normal text-muted-foreground underline"
            action={async () => {
              const result = await resetPrivacyText();
              if (result.ok) {
                toast.success("Texto padrão restaurado.");
                // Descarta também o que foi digitado e não salvo no texto.
                setBody(DEFAULT_PRIVACY_TEXT);
              }
              return result;
            }}
          />
          <Link href="/privacidade" className="flex min-h-11 items-center text-primary underline">
            Ver página
          </Link>
          <Button type="submit" size="xl" className="ml-auto px-7 font-black" disabled={pending}>
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </section>
  );
}
