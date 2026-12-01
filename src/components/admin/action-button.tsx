"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types";

/** Botão que executa uma action direto, sem confirmação. */
export function ActionButton({
  action,
  children,
  disabled,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "action"> & {
  action: () => Promise<ActionResult<null>>;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      {...props}
      disabled={disabled || pending}
      onClick={() =>
        startTransition(async () => {
          const result = await action();
          if (!result.ok) toast.error(result.message);
        })
      }
    >
      {children}
    </Button>
  );
}
