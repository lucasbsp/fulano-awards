import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="font-heading text-2xl font-semibold">Página não encontrada</h1>
      <Link href="/" className={buttonVariants({ variant: "outline", className: "max-sm:h-11" })}>
        Voltar ao início
      </Link>
    </main>
  );
}
