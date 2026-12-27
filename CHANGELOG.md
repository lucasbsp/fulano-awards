# Histórico de versões

As versões seguem o padrão `MAIOR.MENOR.CORREÇÃO`:

- **CORREÇÃO** (1.0.1): conserta algo, sem mudar o que você usa.
- **MENOR** (1.1.0): funcionalidade nova, que não quebra nada.
- **MAIOR** (2.0.0): mudança que pede atenção de quem já tem uma cópia. O aviso vem aqui, no topo da versão.

Cada versão é uma tag no GitHub (`v1.0.0`). Para usar uma versão específica: `git clone --branch v1.0.0 https://github.com/lucasbsp/fulano-awards.git`

## 1.5.0 — 27 de dezembro de 2026

Funcionalidade nova para a noite da premiação. O banco se atualiza sozinho na publicação (as migrations 0011 e 0012 só acrescentam duas colunas), e os dados existentes continuam. **Uma mudança de padrão:** nas janelas de abrir e de encerrar a votação, **Manter os resultados ocultos** agora vem marcado. Se você quer publicar os resultados ao encerrar, escolha essa opção na janela.

**Modo cerimônia**
- Com a votação encerrada, o botão **Modo cerimônia** do painel abre uma tela cheia que revela os vencedores categoria por categoria: indicados, suspense e vencedor, com confete e sons.
- Você define a ordem das categorias (arrastando ou pelas setas) e avança pelo botão, pelo teclado ou por um passador de slides. Há controle de volume.
- No fim, um resumo com a capa e a categoria de cada vencedor, com a última categoria em destaque.

**Resultados ao vivo (opcional, desligado por padrão)**
- Marque **Liberar no site durante a apresentação** e cada vencedor aparece em **Resultados** no momento em que é revelado, sem número de votos. Ao chegar ao resumo, todos os resultados são publicados.
- A página de resultados se atualiza sozinha enquanto a cerimônia não termina.

**Outras melhorias**
- Arrastar para reordenar categorias usa o mesmo comportamento no painel e na cerimônia.

## 1.4.0 — 25 de dezembro de 2026

Funcionalidade nova, **sem efeito até você usar**: os jogos que você já cadastrou continuam iguais, com o link da Steam como link principal. O banco se atualiza sozinho na publicação (a migration 0010 só acrescenta uma tabela e uma coluna e copia os links da Steam), e os dados existentes continuam.

**Várias lojas por jogo**
- Cada jogo aceita vários links: Steam, GOG, Nintendo (EUA e Brasil), Google Play, App Store, Epic, itch.io, PlayStation, Xbox e "Outro link". Um deles é o principal (marcado como **Principal**), e é o que o ícone no cartão do jogo abre.
- **Leitura opcional de nome e capa** para Steam, GOG, Nintendo (lojas dos EUA e do Brasil), Google Play e App Store: cole o link e clique em **Buscar dados**. Nas outras lojas (e em outras páginas da Nintendo) o cadastro é manual. Se a leitura falhar, você preenche nome, link e capa à mão: salvar um jogo nunca depende da loja.
- O cadastro rápido agora funciona com o link de qualquer uma dessas lojas. O mesmo jogo cadastrado por lojas diferentes gera só um aviso de nome parecido (juntar jogos não é possível, porque apagar um jogo apaga os votos dele).
- O aviso "Já existe um jogo com este nome" vale em qualquer cadastro (com ou sem link, em qualquer loja ou digitando o nome à mão), com confirmação antes de salvar.
- **Capa em ícone:** para jogos com imagem quadrada (como os de celular), escolha o formato **Ícone** e a capa aparece sobre um fundo desfocado, sem cortes.
- O texto padrão da política de privacidade cita as novas lojas.

**Outras melhorias**
- Os formulários de Identidade visual e Privacidade mostram um aviso quando há erro ao salvar.
- Os avisos (toasts) aparecem centralizados na tela.
- O guia de publicação explica que o nome `fulano-awards` é só uma sugestão.

**Para quem tem um fork**
- O banco se atualiza sozinho na publicação de produção, sem ação sua.
- Quem personalizou o texto da política de privacidade deve acrescentar as novas lojas (GOG, Nintendo, Google Play e App Store) ao próprio texto: o texto padrão só muda para quem nunca o salvou.
- As colunas `steam_url` e `steam_app_id` da tabela de jogos serão removidas numa versão futura. Não as use em código próprio: leia os links pela tabela `game_links`.
- Prévias de outras branches na Vercel usam o banco de produção e quebram a página de jogos até a produção ser atualizada.

## 1.3.0 — 20 de dezembro de 2026

Funcionalidade nova, **sem efeito até você usar**: quem atualiza e não muda nada continua com os resultados públicos assim que a votação encerra, como antes. O banco se atualiza sozinho na publicação (a mudança só acrescenta duas colunas e duas regras de consistência), e os dados existentes continuam.

**Publicação dos resultados**
- Ao encerrar a votação, você escolhe: **publicar os resultados agora**, **agendar a publicação dos resultados** para uma data e hora, ou **manter os resultados ocultos** até publicar. Depois de encerrada, o painel permite publicar, alterar ou ocultar os resultados quando quiser.
- Enquanto os resultados não são públicos, o visitante não vê a aba "Resultados" nem o link, e a página `/resultados` avisa que ainda não foram divulgados. Só administradores veem os resultados antes, com uma faixa de aviso. Os votos nem são consultados para quem não pode vê-los.
- Quando a publicação tem data, a página mostra uma contagem regressiva "Os resultados saem em…", no mesmo modo escolhido para a contagem da votação. Com a votação aberta, nada sobre a data dos resultados aparece.
- Se você agenda a publicação sem agendar o encerramento, ou antes dele, o painel pergunta o que fazer, com a opção de encerrar junto com a publicação dos resultados.
- Reabrir uma votação remove a publicação agendada e volta ao padrão de publicar ao encerrar.

**Agendamento mais simples no painel**
- O botão **Agendar** saiu. Para agendar, use **Abrir votação** (rascunho) ou **Encerrar votação** (aberta) e escolha "Agendar" dentro do diálogo. A data é obrigatória, e **Alterar** abre o diálogo de novo para mudar ou remover o agendamento.
- O painel se atualiza sozinho quando chega um horário marcado, sem precisar recarregar.
- **Voltar a rascunho** agora pede confirmação.

**Outras melhorias**
- **Encerrar votação** só aparece e só vale com a votação aberta.
- Edições inativas aparecem como "Inativa" e não têm votação: para abrir, agendar ou publicar resultados, ative a edição.
- Tabela de edições com as ações alinhadas e mais espaço entre as informações, no computador e no celular.
- O título dos resultados não repete mais o ano quando o nome da edição já termina com ele.

## 1.2.0 — 11 de dezembro de 2026

Funcionalidade nova, **sem efeito até você configurar**: quem atualiza e não envia nada continua com o mesmo ícone de antes. O banco se atualiza sozinho na publicação (a mudança só acrescenta uma coluna), e os dados existentes continuam.

**Ícone do site (favicon)**
- Em **Identidade visual**, o novo campo "Ícone do site (favicon)" troca o ícone que aparece na aba do navegador. Aceita arquivo PNG, JPEG, WebP, AVIF ou ICO de até 4 MB, ou um link `https` (SVG só por link). O `.ico` vale apenas nesse campo.
- Trocar a imagem apaga a anterior, e **Restaurar padrão** volta ao ícone original.
- O ícone padrão passou de `src/app/favicon.ico` para `public/favicon.ico`, com o mesmo endereço `/favicon.ico`. Quem trocou esse arquivo na própria cópia pode ter um conflito ao sincronizar: mantenha o seu arquivo em `public/favicon.ico`, ou use o novo campo do painel.
- Os navegadores guardam o ícone em cache, então a troca pode demorar um pouco para aparecer.

## 1.1.0 — 11 de dezembro de 2026

Duas funcionalidades novas, **desligadas por padrão**. Quem atualiza e não configura nada vê o site como antes, com uma diferença: um rodapé fino com o link da política de privacidade. Nenhuma ação é necessária: o banco se atualiza sozinho na publicação (veja "Atualizar meu fork/site" no [guia de publicação](docs/GUIA-PUBLICAR.md)). As duas mudanças só acrescentam tabelas e colunas, e os dados existentes continuam.

**Área Sobre (para quem organiza)**
- Apresentação de quem organiza a votação: nome, frase, foto (redonda ou quadrada), bio, botão principal, até 8 links com ícone por site e até 6 trabalhos em destaque com imagem.
- Aparece na página inicial como cartão completo ou faixa fina, em uma página própria (`/sobre`), no rodapé e numa chamada ao final dos resultados.
- No painel, a aba **Sobre** tem o interruptor "Habilitar a área Sobre" e uma pré-visualização das duas telas antes de salvar. Sem o interruptor ligado e sem nome, nada aparece e `/sobre` responde "não encontrada".
- Rodapé fixo em todas as páginas, com o link da política de privacidade e o aviso de direitos.

**Agendamento da votação**
- Cada edição pode ter data e hora para **abrir** e para **encerrar** sozinha, no horário de Brasília. O voto é recusado depois do prazo, e resultados, planilha (CSV) e painel já mostram a edição como encerrada.
- Contagem regressiva para os eleitores, com três opções por edição: não mostrar, dentro do banner ou dentro da caixa dourada. O relógio do servidor define o prazo, então um computador com a hora errada não muda o resultado.
- Ao reabrir uma votação cujo prazo já passou, o painel pergunta se você quer definir um novo prazo ou reabrir sem prazo. Fechar à mão ou reativar a edição limpa o agendamento.

**Outras melhorias**
- Imagens com mais de 4 MB agora são recusadas com aviso ao salvar, em vez de o formulário dizer que salvou e manter a imagem antiga.
- Ao salvar um formulário do Sobre com erro, o painel mostra um aviso e leva até o primeiro campo com problema.
- Guia de publicação com a nova seção "Atualizar meu fork/site".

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
