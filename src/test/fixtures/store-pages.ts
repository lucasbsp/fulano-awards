// Páginas de loja reduzidas, só com o que a leitura usa. Nenhum teste acessa a rede.

export const GOG_PAGE = `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8">
<title>Hollow Knight on GOG.com</title>
<meta property="og:title" content="Hollow Knight 50% off | GOG.COM">
<meta property="og:image" content="https://images.gog-statics.com/abc123_product_card_v2_mobile_slider_639.jpg">
<meta property="og:url" content="https://www.gog.com/en/game/hollow_knight">
</head><body><p>corpo</p></body></html>`;

export const PLAY_PAGE = `<!doctype html>
<html lang="pt-BR"><head>
<meta content='Clash of Clans &#8211; Apps no Google Play' property='og:title'>
<meta property="og:image" content="https://play-lh.googleusercontent.com/AbCdEf=w480-h960">
</head><body></body></html>`;

export const NINTENDO_PAGE = `<!DOCTYPE html>
<html><head>
<meta name="og:title" content="The Legend of Zelda™: Tears of the Kingdom for Nintendo Switch - Nintendo Official Site">
<meta property="og:image" content="https://assets.nintendo.com/image/upload/zelda-totk.jpg">
</head><body></body></html>`;

export const NINTENDO_BR_PAGE = `<!DOCTYPE html>
<html lang="pt-BR"><head>
<meta property="og:title" content="The Legend of Zelda: Ocarina of Time – Nintendo Switch 2 Exclusive - Site Oficial da Nintendo para Brasil">
<meta property="og:image" content="https://assets.nintendo.com/image/upload/c_fill,w_1200/q_auto/f_auto/dpr_2.0/store/software/switch2/70010000130792/1eeacfc0995ba8e6026087489a4cfec835cb5b03dcd32c1c8f4eaba88802900f">
</head><body></body></html>`;

export const PAGE_WITHOUT_OG = `<!DOCTYPE html>
<html><head><title>Sem og</title><meta name="description" content="nada"></head><body></body></html>`;

export const PAGE_STRANGE_IMAGE_HOST = `<!DOCTYPE html>
<html><head>
<meta property="og:title" content="Hades | GOG.COM">
<meta property="og:image" content="https://evil.example/capa.jpg">
</head><body></body></html>`;

export const CONSENT_PAGE = `<!DOCTYPE html>
<html><head><title>Antes de continuar</title></head><body>Aceitar cookies</body></html>`;

export const ITUNES_RESULT = JSON.stringify({
  resultCount: 1,
  results: [
    {
      trackId: 529479190,
      trackName: "Clash of Clans",
      artworkUrl512: "https://is1-ssl.mzstatic.com/image/thumb/Purple/clash/512x512bb.jpg",
    },
  ],
});

export const ITUNES_EMPTY = JSON.stringify({ resultCount: 0, results: [] });
