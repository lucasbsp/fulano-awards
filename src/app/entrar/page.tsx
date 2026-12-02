import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signInDev, signInWithGoogle, signOutAction } from "@/actions/auth";
import { isDevLoginEnabled, isGoogleEnabled } from "@/auth";
import { plural } from "@/components/admin/format";
import { HeroFrame, HeroTitle } from "@/components/awards/awards-hero";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer } from "@/lib/dal";
import {
  getActiveCatalog,
  getActiveEdition,
  getSiteSettings,
} from "@/lib/queries";
import { DEFAULT_SITE_NAME } from "@/lib/site";
import type { CatalogDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { safeCallbackUrl } from "@/lib/validation";

export const metadata: Metadata = { title: "Entrar" };

const errorMessages: Record<string, string> = {
  AccessDenied: "Acesso negado. Use uma conta Google com e-mail verificado.",
  OAuthAccountNotLinked:
    "Este e-mail já foi usado com outro método de entrada.",
  CredentialsSignin: "E-mail inválido.",
};

const chips = [
  "1 voto por categoria",
  "Pode trocar",
  "Resultado no encerramento",
];

const pill = "h-13 w-full rounded-full text-base";

export default function SignInPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <main className="flex w-full flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-130 overflow-hidden rounded-lg border-4 border-primary bg-card">
        {/* O texto invisível guarda o lugar enquanto o nome não chega. */}
        <Suspense
          fallback={
            <SignInBand>
              <span className="invisible">{DEFAULT_SITE_NAME}</span>
            </SignInBand>
          }
        >
          <SiteBand />
        </Suspense>
        <div className="flex flex-col items-center px-6 py-8 text-center sm:px-9">
          <Suspense fallback={<Skeleton className="h-80 w-full" />}>
            <SignInOptions searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

/** Faixa do topo do cartão, com a arte do hero e o nome do site. */
function SignInBand({
  neutral,
  accentColor = null,
  bannerColor = null,
  bannerUrl = null,
  children,
}: {
  neutral?: boolean;
  accentColor?: string | null;
  bannerColor?: string | null;
  bannerUrl?: string | null;
  children: React.ReactNode;
}) {
  return (
    <HeroFrame
      narrow
      neutral={neutral}
      accentColor={accentColor}
      bannerColor={bannerColor}
      bannerUrl={bannerUrl}
      className="px-5 py-11"
    >
      <HeroTitle className="text-3xl wrap-anywhere sm:text-4xl">
        {children}
      </HeroTitle>
    </HeroFrame>
  );
}

async function SiteBand() {
  const [{ siteName }, edition] = await Promise.all([
    getSiteSettings(),
    getActiveEdition(),
  ]);

  return (
    <SignInBand
      neutral={!edition}
      accentColor={edition?.accentColor}
      bannerColor={edition?.bannerColor}
      bannerUrl={edition?.bannerUrl}
    >
      {siteName}
    </SignInBand>
  );
}

/** Ícone oficial do Google, nas quatro cores. */
function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Frase de abertura conforme a situação da votação. */
function Invitation({ catalog }: { catalog: CatalogDTO }) {
  if (!catalog) return "Nenhuma edição em andamento no momento.";

  switch (catalog.edition.votingStatus) {
    case "draft":
      return "A votação ainda não começou.";
    case "closed":
      return "A votação foi encerrada.";
    case "open":
      if (catalog.categories.length === 0) return "A votação está aberta.";
      return (
        <>
          Entre para votar em{" "}
          <strong>
            {plural(catalog.categories.length, "categoria", "categorias")}
          </strong>
          . A votação está aberta.
        </>
      );
  }
}

async function SignInOptions({
  searchParams,
}: Pick<PageProps<"/entrar">, "searchParams">) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  const error = typeof params.error === "string" ? params.error : null;
  const viewer = await getViewer();

  // Sem redirect automático: com uma sessão cujo usuário sumiu do banco,
  // o redirect prenderia a pessoa sem conseguir entrar de novo.
  if (viewer) {
    return (
      <div className="flex w-full flex-col gap-3">
        <p className="mb-3 text-lg wrap-anywhere">
          Você já está conectado como{" "}
          <strong>{viewer.email ?? viewer.name}</strong>.
        </p>
        <Link
          href={callbackUrl}
          className={cn(buttonVariants({ size: "xl" }), pill)}
        >
          Continuar
        </Link>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" size="xl" className={pill}>
            Sair
          </Button>
        </form>
      </div>
    );
  }

  const catalog = await getActiveCatalog();
  const google = isGoogleEnabled();
  const dev = isDevLoginEnabled();

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <p className="text-lg text-pretty">
        <Invitation catalog={catalog} />
      </p>

      {error && (
        <p role="alert" className="text-destructive">
          {errorMessages[error] ?? "Não foi possível entrar. Tente novamente."}
        </p>
      )}

      {google && (
        <form action={signInWithGoogle} className="w-full">
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          {/* <button> simples: as cores seguem a marca do Google, não o tema. */}
          <button
            type="submit"
            className="flex h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-4 text-base font-medium text-[#1f1f1f] ring-primary transition-[box-shadow,translate] hover:ring-4 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary motion-safe:hover:-translate-y-px motion-reduce:transition-none"
          >
            <GoogleIcon />
            Continuar com o Google
          </button>
        </form>
      )}

      {dev && (
        <form
          action={signInDev}
          className="flex w-full flex-col gap-2 text-left"
        >
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <Label htmlFor="email">E-mail (somente desenvolvimento)</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="h-11"
          />
          <Button
            type="submit"
            variant="outline"
            size="xl"
            className="rounded-full"
          >
            Entrar como desenvolvedor
          </Button>
        </form>
      )}

      {!google && !dev && <p>Nenhuma forma de entrada está configurada.</p>}

      {/* Com a votação encerrada (ou sem edição) as regras de voto não se aplicam. */}
      {catalog && catalog.edition.votingStatus !== "closed" && (
        <ul className="flex flex-wrap justify-center gap-2 text-[0.8125rem]">
          {chips.map((chip) => (
            <li key={chip} className="rounded-full bg-popover px-3 py-1.5">
              {chip}
            </li>
          ))}
        </ul>
      )}

      <p className="text-[0.8125rem] leading-normal text-pretty text-muted-foreground">
        Do Google usamos só nome, e-mail e foto.{" "}
        <Link
          href="/privacidade"
          className="whitespace-nowrap underline underline-offset-4"
        >
          Política de privacidade
        </Link>
      </p>

      <Link
        href="/"
        className="flex min-h-11 items-center text-primary underline"
      >
        Ver os indicados sem entrar
      </Link>
    </div>
  );
}
