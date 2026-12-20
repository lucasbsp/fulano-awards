"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Limite do setTimeout: prazos mais distantes disparam uma atualização antes e reagendam.
const MAX_DELAY = 2 ** 31 - 1;
// Folga para o banco já ter passado do horário quando a página for lida de novo.
const MARGIN = 500;

/** Atualiza o painel quando chega o próximo horário marcado (abrir, encerrar ou publicar). */
export function AutoRefresh({ target, serverNow }: { target: number | null; serverNow: string }) {
  const router = useRouter();

  useEffect(() => {
    if (target === null) return;
    // Vale a hora do servidor: o relógio do computador do admin pode estar errado.
    const offset = Date.parse(serverNow) - Date.now();
    const left = () => target - (Date.now() + offset);
    const timer = setTimeout(() => router.refresh(), Math.min(left() + MARGIN, MAX_DELAY));
    // Aba em segundo plano pode atrasar o temporizador: confere de novo na volta.
    const onVisible = () => {
      if (document.visibilityState === "visible" && left() <= 0) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [target, serverNow, router]);

  return null;
}
