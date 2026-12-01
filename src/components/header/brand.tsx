import Image from "next/image";
import Link from "next/link";
import { getSiteSettings } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Marca do cabeçalho: logotipo, se houver; senão o título. Usar dentro de <Suspense>. */
export async function Brand({ className }: { className?: string }) {
  const { siteName, logoUrl } = await getSiteSettings();

  return (
    <Link
      href="/"
      className={cn(
        "flex min-h-11 min-w-0 items-center font-heading text-lg font-black wrap-anywhere text-primary uppercase sm:text-xl",
        className,
      )}
    >
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={siteName}
          width={400}
          height={80}
          loading="eager"
          className="block h-10 w-auto max-w-37.5 object-contain object-left sm:max-w-50"
        />
      ) : (
        siteName
      )}
    </Link>
  );
}
