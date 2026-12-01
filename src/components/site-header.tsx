import { LayoutGridIcon } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccountMenu } from "@/components/header/account-menu";
import { Brand } from "@/components/header/brand";
import { HeaderTabs } from "@/components/header/header-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { getViewer, type SessionUser } from "@/lib/dal";
import { getActiveEdition, getSiteSettings } from "@/lib/queries";

export function SiteHeader() {
  return (
    <header className="border-t-4 border-b border-t-primary bg-[#141414]">
      <Suspense fallback={<HeaderSkeleton />}>
        <HeaderContent />
      </Suspense>
    </header>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex min-h-18 items-center justify-between gap-4 px-4 sm:px-8">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-11 w-24 rounded-full" />
    </div>
  );
}

async function HeaderContent() {
  // Fora do catch: no prerender, connection() interrompe a renderização de propósito.
  await connection();
  const [viewer, edition] = await Promise.all([
    getViewer(),
    // O cabeçalho está no layout: uma falha do banco aqui não pode derrubar a página.
    getActiveEdition().catch((error: unknown) => {
      console.error(error);
      return null;
    }),
    // Adianta a leitura que o <Brand> usa (em cache na requisição).
    getSiteSettings(),
  ]);

  // Com a votação encerrada, todos veem as abas (a parcial do admin fica no /admin).
  if (edition?.votingStatus === "closed") {
    return (
      <div className="flex min-h-18 flex-wrap items-center gap-x-8 px-4 sm:px-8">
        <Brand className="min-h-18 flex-1 sm:flex-none" />
        {/* No celular as abas vão para a segunda linha. */}
        <HeaderTabs className="order-last w-full sm:order-none sm:w-auto" />
        <div className="ml-auto flex items-center gap-2">
          {viewer ? <Account viewer={viewer} /> : <SignInLink />}
        </div>
      </div>
    );
  }

  // Visitante: marca centralizada.
  if (!viewer) {
    return (
      <div className="grid min-h-18 grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-3 px-4 py-2 sm:px-8">
        <span />
        <Brand className="justify-center text-center sm:text-[1.375rem] sm:tracking-[0.14em]" />
        <div className="justify-self-end">
          <SignInLink />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-18 items-center justify-between gap-4 px-4 py-2 sm:px-8">
      <Brand />
      <div className="flex items-center gap-2">
        <Account viewer={viewer} />
      </div>
    </div>
  );
}

function SignInLink() {
  return (
    <Link
      href="/entrar"
      className="flex h-11 items-center rounded-full border-2 border-primary px-4 font-bold text-primary outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-6"
    >
      Entrar
    </Link>
  );
}

function Account({ viewer }: { viewer: SessionUser }) {
  const { name, email, image, isAdmin } = viewer;

  return (
    <>
      {isAdmin && (
        <Link
          href="/admin"
          className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-popover font-bold outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4.5"
        >
          <LayoutGridIcon aria-hidden className="size-4" />
          <span className="sr-only sm:not-sr-only">Painel</span>
        </Link>
      )}
      <AccountMenu name={name} email={email} image={image} isAdmin={isAdmin} showName={!isAdmin} />
    </>
  );
}
