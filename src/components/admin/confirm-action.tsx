"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/types";

type Props = {
  label: string;
  /** Nome acessível quando o rótulo se repete na lista. */
  ariaLabel?: string;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: "default" | "destructive" | "outline" | "ghost" | "link";
  size?: "default" | "sm" | "xs" | "lg" | "xl" | "icon-xl";
  /** Visual do botão que abre o diálogo. */
  triggerClassName?: string;
  /** No lugar do rótulo (um ícone, por exemplo; informe `ariaLabel`). */
  triggerContent?: React.ReactNode;
  action: () => Promise<ActionResult<null>>;
  /** Com `open`, quem usa controla o diálogo e não há botão para abri-lo. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Pede confirmação antes de executar uma action. */
export function ConfirmAction({
  label,
  ariaLabel,
  title,
  description,
  confirmLabel = label,
  variant = "destructive",
  size = "sm",
  triggerClassName,
  triggerContent,
  action,
  open: controlledOpen,
  onOpenChange,
}: Props) {
  const [ownOpen, setOwnOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : ownOpen;
  const setOpen = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
  };
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) toast.error(result.message);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlled && (
        <DialogTrigger
          render={
            <Button
              type="button"
              variant={variant}
              size={size}
              className={triggerClassName}
              aria-label={ariaLabel}
            />
          }
        >
          {triggerContent ?? label}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-t-4 border-t-primary text-left font-normal">
        <DialogHeader>
          <DialogTitle className="pr-10 leading-snug">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="xl"
            onClick={() => setOpen(false)}
            disabled={pending}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="xl"
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={confirm}
            disabled={pending}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
