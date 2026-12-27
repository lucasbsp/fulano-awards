import { useRef, useState } from "react";
import { finishLiveReveal, revealLive, startLiveReveal } from "@/actions/admin/ceremony";
import type { ActionResult } from "@/lib/types";

type Session = {
  /** `false` = ensaio: nada é gravado. */
  on: boolean;
  started: boolean;
  /** Última interrupção vista no preparo. */
  stamp: number | null;
  publish: boolean;
  ids: number[];
};

const idle = (): Session => ({ on: false, started: false, stamp: null, publish: false, ids: [] });

/**
 * Leva a apresentação para o site. As chamadas saem em fila e cada uma manda o
 * acumulado, então a seguinte cobre a que falhou.
 */
export function useLiveReveal() {
  const session = useRef(idle());
  const queue = useRef(Promise.resolve());
  const [warning, setWarning] = useState<string | null>(null);

  async function send(current: Session) {
    let result: ActionResult<null>;
    try {
      if (!current.started) {
        result = await startLiveReveal(current.stamp);
        if (!result.ok) return setWarning(result.message);
        current.started = true;
      }
      result = current.publish ? await finishLiveReveal() : await revealLive(current.ids);
    } catch {
      return setWarning("Não foi possível atualizar o site.");
    }
    setWarning(result.ok ? null : result.message);
  }

  function sync() {
    const current = session.current;
    if (current.on) queue.current = queue.current.then(() => send(current));
  }

  return {
    warning,
    retry: sync,
    start(on: boolean, stamp: number | null) {
      session.current = { ...idle(), on, stamp };
      setWarning(null);
      sync();
    },
    reveal(categoryId: number) {
      const current = session.current;
      // Voltar não desfaz: a lista só cresce.
      if (current.ids.includes(categoryId)) return;
      current.ids = [...current.ids, categoryId];
      sync();
    },
    publish() {
      session.current.publish = true;
      sync();
    },
  };
}
