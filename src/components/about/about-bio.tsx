import { parseSimpleText, type PrivacyBlock } from "@/lib/privacy";

/** Texto simples do admin: só texto do React, nunca HTML. */
export function AboutBio({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-3.5 text-[17px] leading-relaxed wrap-anywhere">
      {parseSimpleText(text).map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}

function Block({ block }: { block: PrivacyBlock }) {
  switch (block.type) {
    case "heading":
      return <h3 className="mt-3 text-lg font-black text-primary">{block.text}</h3>;
    case "paragraph":
      return <p>{block.text}</p>;
    case "list":
      return (
        <ul className="flex list-disc flex-col gap-2 pl-5.5">
          {block.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
  }
}
