"use client";

import { Button } from "@/components/ui/button";
import { DEFAULT_SITE_NAME } from "@/lib/site";
import "./globals.css";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <title>{`Algo deu errado | ${DEFAULT_SITE_NAME}`}</title>
        <h1 className="text-2xl font-semibold">Algo deu errado</h1>
        <Button onClick={() => retry()}>Tentar novamente</Button>
      </body>
    </html>
  );
}
