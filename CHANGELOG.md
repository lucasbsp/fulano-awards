# Histórico de versões

As versões seguem o padrão `MAIOR.MENOR.CORREÇÃO`:

- **CORREÇÃO** (1.0.1): conserta algo, sem mudar o que você usa.
- **MENOR** (1.1.0): funcionalidade nova, que não quebra nada.
- **MAIOR** (2.0.0): mudança que pede atenção de quem já tem uma cópia. O aviso vem aqui, no topo da versão.

Cada versão é uma tag no GitHub (`v1.0.0`). Para usar uma versão específica: `git clone --branch v1.0.0 https://github.com/lucasbsp/fulano-awards.git`

## 1.0.0 — 2 de dezembro de 2026

Primeira versão estável.

**Para quem vota**
- Categorias e jogos em carrosséis, com busca, voto único por categoria (que pode ser trocado até o encerramento) e login com Google.
- Resultados públicos quando a votação é encerrada, com selo de **Empate** quando há mais de um primeiro lugar.
- Layout revisado para celular, com áreas de toque de 44 px.
- Link da Steam como ícone ao lado do título do jogo.

**Para quem administra**
- Painel com visão geral, edições, categorias, jogos, identidade visual e administradores.
- Várias edições, cada uma com cor do título, cor do banner e imagem de banner próprias.
- Resultados parciais em janela, com data e hora; a planilha (CSV) leva o prefixo `parcial-` e as colunas "Situação" e "Gerado em" enquanto a votação está aberta.
- Cadastro de jogo pelo link da Steam, com capa automática (inclusive de jogos novos).
- Botões clicáveis mostram o ponteiro de mãozinha.

**Para quem publica**
- Guias em português para publicar (Vercel, Neon, Google), usar o painel e mexer no código.
- As migrations do banco rodam sozinhas a cada publicação na Vercel.
