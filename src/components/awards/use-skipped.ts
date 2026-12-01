import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseSkipped, skippedStore } from "@/lib/skipped";

/** Também ouve o `storage`, disparado por mudanças feitas em outra aba. */
function subscribe(onChange: () => void) {
  const unsubscribe = skippedStore.subscribe(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    unsubscribe();
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Ids marcados como pulados na edição. No servidor e na hidratação a lista é
 * vazia; o valor do navegador entra logo depois, sem divergência.
 */
export function useSkipped(editionId: number | undefined) {
  const raw = useSyncExternalStore(
    subscribe,
    () => (editionId === undefined ? "" : skippedStore.read(editionId)),
    () => "",
  );
  const marked = useMemo(() => parseSkipped(raw), [raw]);
  const mark = useCallback(
    (categoryId: number, skipped: boolean) => {
      if (editionId !== undefined) skippedStore.set(editionId, categoryId, skipped);
    },
    [editionId],
  );
  return [marked, mark] as const;
}
