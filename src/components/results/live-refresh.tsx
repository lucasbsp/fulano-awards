"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Busca a página de novo a cada `interval` ms (aba oculta não busca). Com `limit`,
 * para depois desse tempo, até a pessoa voltar à aba: uma página esquecida aberta
 * não mantém o banco acordado.
 */
export function LiveRefresh({ interval, limit = Infinity }: { interval: number; limit?: number }) {
  const router = useRouter();

  useEffect(() => {
    let since = Date.now();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - since < limit) router.refresh();
    }, interval);
    // Quem volta à aba não espera o próximo intervalo, e o prazo recomeça.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      since = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [interval, limit, router]);

  return null;
}
