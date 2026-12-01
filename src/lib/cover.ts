// Limites do upload de imagens (capa, banner, categoria, logo), no formulário e no servidor.

// 4 MB decimais: sobra folga para os demais campos dentro do bodySizeLimit ("4mb").
export const MAX_COVER_BYTES = 4_000_000;
export const COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
