// Puro, sem dependências: usado na página pública, no admin e na validação.

export const MAX_PRIVACY_TEXT_LENGTH = 10_000;

/** Texto usado enquanto o admin não grava um próprio. O contato é acrescentado pela página. */
export const DEFAULT_PRIVACY_TEXT = `Este é um site de votação nos melhores jogos por categoria, sem fins comerciais. Ver os indicados não exige login. Para votar, você entra com a sua conta Google.

## O que guardamos

- Do login com Google: nome, e-mail, foto de perfil, o identificador da conta e os códigos de acesso que o Google envia ao entrar. A sua senha nunca chega a este site.
- Os seus votos: o jogo escolhido em cada categoria.
- No seu navegador: um cookie que mantém você conectado e a lista das categorias que você pulou.

## Para que usamos

- Identificar quem está votando e garantir um voto por pessoa em cada categoria.
- Mostrar os seus votos e o seu nome e foto quando você está conectado.
- Somar os resultados. Eles são publicados só como totais, sem dizer quem votou em quê.

## Com quem compartilhamos

- Não vendemos os seus dados nem usamos para publicidade.
- O site depende de serviços de terceiros: Google (login), Vercel (hospedagem e imagens) e Neon (banco de dados).
- Algumas imagens vêm de outros servidores, como as capas das lojas de jogos (Steam, GOG, Nintendo, Google Play e App Store). Esses servidores recebem o endereço IP de quem visita.

## Como apagar os seus dados

Enquanto a votação estiver aberta, você pode trocar ou retirar os seus votos. Para apagar a conta e tudo o que está ligado a ela, ou tirar dúvidas, use o contato abaixo. Você também pode remover o acesso do site nas configurações da sua conta Google.`;

/** Quebras de linha em LF e sem sobras nas pontas, para gravar e comparar. */
export function normalizePrivacyText(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

export type PrivacyBlock =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

/**
 * Texto simples em blocos: "## " é subtítulo, linhas "- " formam lista e o resto
 * é parágrafo. Linha em branco separa blocos. Nada é tratado como HTML.
 */
export function parsePrivacyText(text: string): PrivacyBlock[] {
  const blocks: PrivacyBlock[] = [];
  /** Parágrafo ou lista que ainda aceita linhas. */
  let open: Extract<PrivacyBlock, { type: "paragraph" | "list" }> | null = null;

  for (const raw of normalizePrivacyText(text).split("\n")) {
    const line = raw.trim();
    if (!line) {
      open = null;
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "heading", text: line.slice(3).trim() });
      open = null;
    } else if (line.startsWith("- ")) {
      const item = line.slice(2).trim();
      if (open?.type === "list") open.items.push(item);
      else blocks.push((open = { type: "list", items: [item] }));
    } else if (open?.type === "paragraph") {
      open.text += ` ${line}`;
    } else {
      blocks.push((open = { type: "paragraph", text: line }));
    }
  }
  return blocks;
}

// Mesmo formato simples em outros textos do site (ex.: bio da área Sobre).
export type TextBlock = PrivacyBlock;
export const parseSimpleText = parsePrivacyText;
export const normalizeSimpleText = normalizePrivacyText;
