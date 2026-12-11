"use client";

import { XIcon } from "lucide-react";
import { startTransition, useActionState, useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { FieldError } from "@/components/admin/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MAX_COVER_BYTES } from "@/lib/cover";
import { filesError } from "@/lib/image-input";
import type { FormState } from "@/lib/types";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

// Referência estável: quem usa percebe erros novos comparando o objeto.
const NO_ERRORS: Record<string, string> = {};

type Props = {
  triggerLabel: string;
  triggerAriaLabel?: string;
  /** No lugar do rótulo (ícone e texto, por exemplo). */
  triggerContent?: React.ReactNode;
  triggerVariant?: React.ComponentProps<typeof Button>["variant"];
  triggerSize?: React.ComponentProps<typeof Button>["size"];
  triggerClassName?: string;
  title: string;
  action: Action;
  /** À esquerda no rodapé (excluir, por exemplo). Botões aqui usam `type="button"`. */
  footerStart?: React.ReactNode;
  children: (fieldErrors: Record<string, string>) => React.ReactNode;
};

/** Formulário em diálogo; fecha sozinho quando a action devolve `ok`. */
export function FormDialog({
  triggerLabel,
  triggerAriaLabel,
  triggerContent,
  triggerVariant = "default",
  triggerSize = "xl",
  triggerClassName,
  title,
  action,
  footerStart,
  children,
}: Props) {
  const [open, setOpen] = useState(false);

  // O Next preserva o estado entre navegações: não voltar com o diálogo aberto.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={triggerVariant}
            size={triggerSize}
            className={triggerClassName}
            aria-label={triggerAriaLabel}
          />
        }
      >
        {triggerContent ?? triggerLabel}
      </DialogTrigger>
      {/* Cabeçalho e rodapé fixos; só o corpo rola. */}
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden border-t-4 border-t-primary p-0 text-left font-normal sm:max-w-150"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b py-3 pr-3 pl-6">
          <DialogTitle className="text-lg font-bold wrap-anywhere">{title}</DialogTitle>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-xl" />}>
            <XIcon aria-hidden />
            <span className="sr-only">Fechar</span>
          </DialogClose>
        </DialogHeader>
        {/* Montado só com o diálogo aberto: cada abertura começa limpa. */}
        <DialogForm action={action} footerStart={footerStart} onDone={() => setOpen(false)}>
          {children}
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

function DialogForm({
  action,
  footerStart,
  onDone,
  children,
}: Pick<Props, "action" | "footerStart" | "children"> & { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.ok) {
        toast.success(result.message ?? "Salvo.");
        onDone();
      }
      return result;
    },
    {},
  );
  const [sizeError, setSizeError] = useState<string>();
  const message = !state.ok ? state.message : undefined;

  return (
    // onSubmit em vez de `action`: o React limparia os campos mesmo com erro.
    <form
      className="flex min-h-0 flex-1 flex-col"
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
        startTransition(() => formAction(formData));
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {children(state.fieldErrors ?? NO_ERRORS)}
      </div>
      <div className="flex flex-col gap-2 border-t px-6 py-4">
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <FieldError message={sizeError} />
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>{footerStart}</div>
          <div className="ml-auto flex gap-2.5">
            <DialogClose render={<Button type="button" variant="outline" size="xl" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" size="xl" className="px-7 font-black" disabled={pending}>
              {pending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
