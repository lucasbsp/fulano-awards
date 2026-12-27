# Guia do painel

Para quem administra o site. Entre com o seu e-mail de administrador e clique em **Painel**, no alto da tela.

## Como as coisas se organizam

- **Edição:** uma premiação, como "Awards 2026". O site mostra **uma edição ativa** por vez.
- **Categoria:** como "Jogo do Ano". Pertence a uma edição.
- **Jogo:** é cadastrado uma vez e pode concorrer em várias categorias.

Um jogo só aparece no site se estiver **em pelo menos uma categoria** da edição ativa.

## Montar uma votação

1. **Visão geral** → **Nova edição**: informe nome e ano. Se não houver outra ativa, ela já fica ativa, como **Rascunho**.
2. **Categorias** → **Nova categoria**: informe o nome e, se quiser, uma descrição. Na parte **Aparência** ficam a cor e as imagens.
   - Para mudar a ordem, arraste a categoria pelo puxador à esquerda.
3. **Jogos**:
   - **Cadastro rápido pelo link de uma loja:** cole o endereço da página do jogo (Steam, GOG, Nintendo (EUA ou Brasil), Google Play ou App Store), clique em **Buscar dados**, escolha as categorias e **Cadastrar**. O nome e a capa vêm sozinhos.
   - **Novo jogo:** para jogos de outras lojas, ou para colocar descrição e uma capa sua. Você pode juntar **vários links de lojas** no mesmo jogo.
   - Na lista, você muda as categorias de cada jogo.

   **Lojas dos jogos**
   - Com **leitura automática** de nome e capa: Steam, GOG, Nintendo (lojas dos EUA e do Brasil, páginas `/store/products/`), Google Play e App Store. Cole o link e clique em **Buscar dados**.
   - Só **link manual** (você digita nome e capa): Epic, itch.io, PlayStation, Xbox, outras páginas da Nintendo e "Outro link".
   - Marque **Principal** no link que o ícone do cartão do jogo deve abrir.
   - **Formato da capa:** **Larga** (imagem horizontal, como a da Steam) ou **Ícone** (imagem quadrada, como a de apps de celular, que aparece com um fundo desfocado).
   - Se a busca falhar (a loja pode estar fora do ar ou ter mudado o site), nada se perde: preencha o nome, o link e a capa à mão. Salvar o jogo nunca depende da loja.
   - O mesmo jogo cadastrado por lojas diferentes gera só um aviso de nome parecido: ao digitar um nome que já existe (ignorando maiúsculas, acentos e espaços extras), o painel avisa embaixo do campo e pede confirmação antes de salvar, com ou sem link e em qualquer loja. O aviso não impede o cadastro, porque nomes iguais podem ser legítimos. Para ter um jogo só, adicione a outra loja como link no jogo que já existe: juntar dois jogos não é possível, porque apagar um jogo apaga os votos dele.
4. Revise as categorias e os jogos de cada uma. Enquanto a edição for rascunho, o site mostra que a votação ainda não começou, **sem os jogos**.
5. Em **Visão geral**, clique em **Abrir votação** e confira o site.

## Durante e depois da votação

| Botão em **Visão geral** | O que faz |
|---|---|
| **Abrir votação** / **Reabrir votação** | libera os votos; no rascunho, também permite [agendar a abertura](#agendar-abertura-e-encerramento) |
| **Encerrar votação** | bloqueia novos votos (na hora ou [agendado](#agendar-abertura-e-encerramento)) e pergunta [o que fazer com os resultados](#ocultar-ou-agendar-a-publicação-dos-resultados). Só aparece com a votação aberta |
| **Voltar a rascunho** | esconde a votação do público e apaga o agendamento; os votos são mantidos, e o painel pede confirmação |
| **Ver resultados parciais** / **Ver resultados** | mostra os números só para administradores (antes ou depois de encerrar) |
| **Publicar resultados** | com a votação encerrada e os resultados ocultos sem data, abre a janela **Resultados da edição**, já com **Publicar resultados agora** marcado |
| **Alterar a publicação dos resultados** | com a votação encerrada e a publicação dos resultados agendada, muda a data, publica na hora ou mantém os resultados ocultos |
| **Ocultar resultados** | com os resultados já públicos, esconde os resultados de novo |
| **Visualizar planilha** | mostra os números na tela |
| **Exportar CSV** | baixa a planilha (abre no Excel), com Edição, Ano, Categoria, Jogo, Votos e Percentual |

## Agendar abertura e encerramento

Em vez de abrir e encerrar a votação na hora certa, você pode deixar o site fazer isso sozinho. O agendamento fica dentro dos próprios botões, no cartão da votação ou na linha da edição, em **Visão geral**:

- **Abrir votação** (rascunho): escolha **Abrir agora** ou **Agendar a abertura**. Ao agendar, informe **Abre em** e, se quiser, **Encerra em** (vazio: você encerra quando quiser) e o que fazer com os resultados.
- **Encerrar votação** (aberta): escolha **Encerrar agora** ou **Agendar o encerramento** e informe **Encerra em**.

A data é obrigatória para agendar. A única exceção: se a publicação dos resultados estiver agendada e você deixar o encerramento sem data, o painel oferece encerrar junto com a publicação.

**Alterar ou remover.** Clique em **Alterar**, ao lado de "Abre em…" ou "Encerra em…". Ali também dá para escolher **Remover o agendamento**. Remover a abertura apaga junto o encerramento agendado; remover o encerramento deixa a votação aberta. Nos dois casos, uma data marcada para os resultados também sai, e eles ficam ocultos até você publicar.

**Horário.** Datas e horas valem no horário de Brasília, não importa onde você ou os eleitores estejam. Em **Visão geral** o agendamento aparece escrito, por exemplo "Encerra em 20/12 às 23:59" ou "Encerrada automaticamente em 20/12 às 23:59". Não precisa deixar o painel aberto: a virada acontece no horário combinado.

**Contagem regressiva para os eleitores.** Quando há uma data marcada, a mesma janela mostra três opções (com a votação encerrada, ao [agendar a publicação dos resultados](#ocultar-ou-agendar-a-publicação-dos-resultados)):

| Opção | O que o público vê |
|---|---|
| **Não mostrar** | só uma linha com a data, por exemplo "Encerra em 20/12/2026 às 23:59" |
| **Dentro do banner** | caixas grandes com dias, horas, minutos e segundos logo abaixo do selo de status |
| **Dentro da caixa dourada** | a mesma contagem, mais discreta, dentro do aviso "Escolha o seu favorito…" |

Na última hora a contagem fica vermelha com o texto "Últimos minutos para votar". Sem nenhuma data agendada, o site fica exatamente como era.

**Reabrir depois do prazo.** Se a votação encerrou pelo prazo e você clica em **Reabrir votação**, o painel pergunta o que fazer:

- **Definir um novo prazo:** informe a nova data e hora de encerramento.
- **Reabrir sem prazo:** a votação fica aberta até você clicar em **Encerrar votação**.

Se os resultados estavam ocultos ou com data para sair, o painel avisa antes: reabrir **remove** essa escolha. Se você definir um novo prazo, os resultados são publicados quando ele vencer; para ocultá-los, altere o agendamento.

**O agendamento de abertura e encerramento é limpo** quando você encerra a votação à mão, volta a rascunho ou ativa uma edição de novo (ela sempre volta como Rascunho). Se precisar, agende outra vez.

## Ocultar ou agendar a publicação dos resultados

Encerrar a votação e mostrar os resultados podem ser momentos diferentes. Isso serve, por exemplo, para revelar os vencedores em uma live. Na janela de abrir ou encerrar a votação, **Manter os resultados ocultos** já vem marcado, a não ser que você tenha salvo outra escolha.

**Ao encerrar.** A janela de **Encerrar votação** tem três opções em **Publicação dos resultados**:

| Opção | O que acontece |
|---|---|
| **Publicar resultados agora** (ou **ao encerrar**, se o encerramento for agendado) | todo mundo vê os resultados assim que a votação encerra |
| **Agendar a publicação dos resultados** | você informa a data e a hora (horário de Brasília); até lá, só administradores veem |
| **Manter os resultados ocultos** | ninguém além dos administradores vê, até você publicar os resultados |

As mesmas escolhas aparecem em **Agendar a abertura**. O que for salvo vale quando a votação encerrar sozinha, e já vem marcado se você encerrar à mão.

**Avisos antes de salvar.** Os resultados nunca saem antes de a votação encerrar. Por isso o painel pode pedir uma confirmação:

- **Você marcou a data dos resultados, mas não a do encerramento:** ao confirmar, a votação encerra junto com a publicação dos resultados.
- **A data dos resultados é antes do encerramento:** escolha entre antecipar o encerramento para a data dos resultados ou manter o encerramento e publicar os resultados junto.

Em **Voltar e editar**, nada é salvo e o que você digitou continua lá.

**Depois de encerrar.** O cartão mostra **Resultados ocultos**, **Resultados agendados** ou **Resultados públicos**, com um botão para cada situação:

- **Publicar resultados** (ocultos, sem data): a janela **Resultados da edição** já vem com **Publicar resultados agora** marcado. Confirme no botão de baixo para os resultados ficarem visíveis para todo mundo, ou marque outra opção.
- **Alterar a publicação dos resultados** (agendados): a janela vem com **Agendar a publicação dos resultados** marcado e a data atual.
- **Ocultar resultados** (públicos): esconde os resultados de novo.

Na janela, o botão de baixo acompanha a opção marcada: **Publicar resultados agora**, **Agendar publicação dos resultados** ou **Manter resultados ocultos**. Ao agendar, você também escolhe a **Contagem regressiva para os eleitores**.

Para o público, a data da publicação dos resultados só aparece depois que a votação encerra.

**Reabrir a votação** apaga a data marcada e a opção de ocultar os resultados. **Voltar a rascunho** e **Ativar** a edição de novo também apagam.

## Modo cerimônia (noite da premiação)

Com a votação encerrada, o botão **Modo cerimônia**, em **Visão geral**, abre uma tela cheia que revela os vencedores um a um, para projetar na TV ou compartilhar numa chamada. Só administradores têm acesso, e funciona mesmo com os resultados ocultos.

**Antes da noite**

- Para manter a surpresa, deixe os [resultados ocultos](#ocultar-ou-agendar-a-publicação-dos-resultados) ao encerrar a votação (é a opção que já vem marcada). Se eles estiverem públicos, a tela avisa.
- Na primeira tela, coloque as categorias na ordem da revelação (a principal por último), arrastando pelo puxador à esquerda ou pelos botões de seta. A ordem fica salva e não muda a ordem da página inicial.
- Categorias sem nenhum voto ficam de fora.

**Liberar no site durante a apresentação**

Na primeira tela há essa caixa, desmarcada. Marcada, o público acompanha em **Resultados** (a aba e o aviso na página inicial aparecem sozinhos):

- cada categoria aparece no site quando o vencedor é revelado na sua tela, só com o vencedor (ou os empatados), sem número de votos. A página se atualiza sozinha a cada poucos segundos;
- quem já estava com a página de resultados aberta **antes** de você começar não precisa recarregar: com a votação encerrada, ela confere a cada 15 segundos se a cerimônia começou ou se os resultados foram publicados. Depois de uma hora parada, só volta a conferir quando a pessoa retorna à aba. A página inicial não se atualiza sozinha;
- voltar uma cena não tira do site o que já saiu;
- ao chegar no resumo final, **todos os resultados são publicados**, como em **Publicar resultados agora**;
- se você sair no meio, o que já foi revelado continua no site. Ao voltar, a caixa vem marcada e diz quantas categorias já saíram;
- para ensaiar, deixe desmarcada: nada muda no site. A caixa não aparece se os resultados já estiverem públicos.

No painel, o cartão da edição mostra **Revelação ao vivo: X de N**, com os botões para publicar tudo ou **Ocultar resultados** (tira do site o que já saiu). Reabrir a votação, voltar a rascunho, ativar a edição de novo ou mudar a publicação dos resultados também encerra a revelação.

Se o site não puder ser atualizado (internet caiu, por exemplo), a cerimônia continua e um aviso aparece no alto da sua tela. O que faltou vai junto na próxima categoria, ou use **Tentar de novo**.

**Durante a apresentação**

Para cada categoria aparecem os indicados, o suspense e o vencedor (em caso de empate, todos). Não aparece a contagem de votos. No fim, um resumo com todos os vencedores.

| Para | Use |
|---|---|
| avançar | o botão da tela, espaço, seta para a direita ou o passador de slides |
| voltar | **Voltar**, seta para a esquerda ou o passador |
| sair | **Sair** (volta ao painel) |
| ajustar o som | controle de volume no alto da tela (clique no alto-falante para silenciar) |
| esconder as barras do navegador | F11, na maioria dos computadores |

Numa chamada, para os outros ouvirem, compartilhe a aba do navegador **com o áudio**. Recarregar a página volta ao começo.

## Várias edições

Na tabela **Edições**:

- **Ativar** coloca a edição no site. Por segurança, ela sempre entra como **Rascunho**: para votar, é preciso abrir a votação. Se ela estava encerrada, os resultados deixam de ser públicos até a votação encerrar de novo.
- **Desativar** tira a edição do ar sem apagar nada. O site passa a mostrar "Em breve".
- **Edição inativa** aparece como "Inativa" e não tem votação: para abrir, agendar ou publicar resultados, ative a edição primeiro.
- **Excluir** apaga a edição, as categorias e os votos dela. A edição ativa não pode ser excluída.

> **Atenção:** excluir um jogo, uma categoria ou uma edição apaga também os votos ligados a eles, e não dá para desfazer. A confirmação mostra quantos votos serão perdidos. Antes, baixe o CSV se quiser guardar o resultado.

## Deixar com a sua cara

| Onde | O que muda |
|---|---|
| **Identidade visual** | nome do site, cor principal, logotipo e ícone do site (favicon) |
| **Visão geral** → **Editar** (na edição) | cor do título (o nome da edição no topo do site), imagem do topo e cor do banner (usada quando não há imagem) de qualquer edição, inclusive a ativa |
| **Categorias** → **Editar** → **Aparência** | cor, miniatura e fundo de cada categoria |

Uma prévia mostra o resultado antes de salvar. **Restaurar padrão** volta ao visual original.

O **Ícone do site (favicon)** é a imagem pequena que aparece na aba do navegador. Use uma imagem quadrada, de preferência PNG (arquivos .ico também são aceitos), com pelo menos 64×64 px: ela é usada do jeito que você enviar, sem recorte. Se você não enviar nada, o site continua com o ícone original. Depois de trocar, o navegador pode demorar a mostrar o novo ícone, porque ele guarda o antigo; atualizar a página algumas vezes ou fechar e abrir a aba costuma resolver. **Restaurar padrão** também volta o ícone ao original.

Imagens podem ser um link que comece com `https://` ou um arquivo JPEG, PNG, WebP ou AVIF de até 4 MB.

| Imagem | Tamanho recomendado | Dica |
|---|---|---|
| Imagem do topo (banner da edição) | 1920×480 | deixe o importante no centro: no celular as laterais são cortadas |
| Miniatura da categoria | 660×300 | fica um pouco escurecida |
| Fundo da categoria | 1920×360 | o centro fica coberto: deixe o importante nas bordas e no alto |
| Logotipo | 80 de altura, até 400 de largura | com fundo transparente |

Se uma tela tem duas imagens e o salvamento falhar pelo tamanho, salve uma de cada vez. Imagens por link podem sair do ar se o site de origem as remover.

## Sobre

Na aba **Sobre** você divulga o seu trabalho no site: quem você é, onde te encontrar e o que você faz. O perfil é um só (uma pessoa, uma marca ou um canal), com um nome só.

**Enquanto a área estiver desabilitada, nada muda no site.** Quem já tem o site e não mexe nessa aba continua com tudo como estava. A área só aparece quando está habilitada **e** tem um nome.

| Campo | Para que serve |
|---|---|
| **Habilitar a área Sobre** | habilita e desabilita. Vem desabilitada |
| **Onde mostrar na página inicial** | **Cartão completo** (abaixo do banner) ou **Faixa fina** |
| **Nome** | até 60 caracteres. Obrigatório para habilitar a área |
| **Frase curta** | até 120 caracteres, opcional |
| **Foto ou logotipo** | link ou arquivo (como nas imagens de Identidade visual), com formato **redonda** ou **quadrada** |
| **Bio** | texto sobre você, com o mesmo formato da política de privacidade: `## ` para subtítulo, `- ` para lista e uma linha em branco entre os blocos. Até 3.000 caracteres |
| **Botão principal** | um botão de destaque, como "Assistir no YouTube". Preencha o texto e o endereço, ou deixe os dois vazios |
| **Onde encontrar** | até 8 links (redes, site, loja). Use as setas para mudar a ordem |
| **Trabalhos em destaque** | até 6 itens, cada um com capa, título, descrição, endereço e texto do botão (vazio: "Ver"). Use as setas para mudar a ordem |

Todos os endereços precisam começar com `https://`.

Perto do botão **Salvar** fica a **Pré-visualização**, que mostra o que você preencheu **antes de salvar**. Use os botões **Página inicial** (o cartão ou a faixa) e **Página Sobre** para alternar. Fotos e capas escolhidas também aparecem, mesmo ainda não enviadas. A prévia é só uma ilustração: não tem cliques e rola dentro do quadro. Ela aparece mesmo com a área desabilitada, mas o site só mostra o Sobre depois de você habilitar e salvar. Depois de salvar, confira em **Ver a página Sobre**.

### Onde o Sobre aparece no site

Com a área habilitada e com nome:

- **Página inicial:** logo abaixo do banner, o cartão (foto, nome, frase, até 3 links e o botão "Conhecer o trabalho") ou a faixa fina, conforme a sua escolha.
- **Página `/sobre`:** foto, nome, frase, botão principal, a bio, "Onde encontrar" e "Trabalhos em destaque". Partes sem conteúdo não aparecem. Sem foto, o site mostra um círculo com as iniciais do nome.
- **Rodapé:** uma linha com a sua foto pequena, "Organizado por" e o nome, e o link "Sobre" para a página.
- **Resultados:** no fim da página, o convite "Gostou? Conheça o trabalho de ...".

Com a área desabilitada (ou sem nome), nada disso aparece e `/sobre` mostra "página não encontrada".

**Rodapé em todos os sites:** independentemente do Sobre, todas as páginas públicas têm no rodapé o link **Política de privacidade** e o aviso "© ano e nome do site". O painel (`/admin`) não tem esse rodapé.

## Política de privacidade

Na aba **Privacidade**:

1. Preencha o **E-mail de contato**, que aparece publicamente. Sem ele, a página orienta a falar com quem organiza a votação.
2. Revise o **Texto da política** e confira se ele descreve o seu uso. Para formatar:
   - linha começando com `## ` vira subtítulo;
   - linhas começando com `- ` viram uma lista;
   - uma linha em branco separa os blocos.
3. Clique em **Salvar** e confira em **Ver página**.

**Restaurar texto padrão** volta o texto original e mantém o e-mail.

## Administradores

A lista de quem acessa o painel fica na Vercel, não aqui. Veja [Trocar ou adicionar administradores](GUIA-PUBLICAR.md#trocar-ou-adicionar-administradores).
