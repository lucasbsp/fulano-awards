import { useState } from "react";
import { toast } from "sonner";
import type { FormState } from "@/lib/types";

/** Aviso de erro de um envio (o campo vermelho pode estar fora da tela). */
export function toastFormError(result: FormState) {
  const messages = Object.values(result.fieldErrors ?? {});
  const text = result.message ?? messages[0];
  if (text) {
    toast.error(messages.length > 1 ? `${text} (e mais ${messages.length - 1})` : text);
  }
}

/** Erros por campo que somem quando a pessoa mexe no campo (até o próximo envio). */
export function useClearableErrors(state: FormState) {
  const [cleared, setCleared] = useState<{ state: FormState; keys: string[] }>({
    state,
    keys: [],
  });
  const current = cleared.state === state ? cleared : { state, keys: [] };
  const errors = Object.fromEntries(
    Object.entries(state.fieldErrors ?? {}).filter(([key]) => !current.keys.includes(key)),
  );
  function clear(...keys: string[]) {
    setCleared({ state, keys: [...current.keys, ...keys] });
  }
  return { errors, clear };
}
