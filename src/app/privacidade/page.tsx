import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_PRIVACY_TEXT, parsePrivacyText, type PrivacyBlock } from "@/lib/privacy";
import { getPrivacySettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Política de privacidade" };

const headingClass = "mt-5 text-xl font-black text-primary";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 leading-relaxed wrap-anywhere">
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-[1.75rem] leading-tight font-black">
          Política de privacidade
        </h1>
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <PrivacyBody />
        </Suspense>
      </div>

      <Link href="/" className="flex min-h-11 w-fit items-center text-primary underline">
        Voltar para a página inicial
      </Link>
    </main>
  );
}

/** Texto salvo (ou o padrão) e, no fim, o contato. */
async function PrivacyBody() {
  const { contactEmail, body } = await getPrivacySettings();

  return (
    <>
      {parsePrivacyText(body ?? DEFAULT_PRIVACY_TEXT).map((block, index) => (
        <Block key={index} block={block} />
      ))}

      <h2 className={headingClass}>Contato</h2>
      <p>
        Para tirar dúvidas ou pedir a exclusão dos seus dados,{" "}
        {contactEmail ? (
          <>
            escreva para{" "}
            <a href={`mailto:${contactEmail}`} className="text-primary underline">
              {contactEmail}
            </a>
            .
          </>
        ) : (
          "fale com quem organiza a votação."
        )}
      </p>
    </>
  );
}

// Só texto do React: o que o admin digita nunca vira HTML.
function Block({ block }: { block: PrivacyBlock }) {
  switch (block.type) {
    case "heading":
      return <h2 className={headingClass}>{block.text}</h2>;
    case "paragraph":
      return <p>{block.text}</p>;
    case "list":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
  }
}
