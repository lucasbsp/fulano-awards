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
   - **Cadastro rápido pelo link da Steam:** cole o endereço da página do jogo, clique em **Buscar na Steam**, escolha as categorias e **Cadastrar**. O nome e a capa vêm sozinhos.
   - **Novo jogo:** para jogos fora da Steam, ou para colocar descrição e uma capa sua.
   - Na lista, você muda as categorias de cada jogo.
4. Revise as categorias e os jogos de cada uma. Enquanto a edição for rascunho, o site mostra que a votação ainda não começou, **sem os jogos**.
5. Em **Visão geral**, clique em **Abrir votação** e confira o site.

## Durante e depois da votação

| Botão em **Visão geral** | O que faz |
|---|---|
| **Abrir votação** / **Reabrir votação** | libera os votos |
| **Encerrar votação** | bloqueia novos votos e **torna os resultados públicos** |
| **Voltar a rascunho** | esconde a votação do público |
| **Ver resultados parciais** | mostra o andamento só para administradores |
| **Visualizar planilha** | mostra os números na tela |
| **Exportar CSV** | baixa a planilha (abre no Excel), com Edição, Ano, Categoria, Jogo, Votos e Percentual |

## Várias edições

Na tabela **Edições**:

- **Ativar** coloca a edição no site. Por segurança, ela sempre entra como **Rascunho**: para votar, é preciso abrir a votação. Se ela estava encerrada, os resultados voltam a ser públicos só depois de encerrar de novo.
- **Desativar** tira a edição do ar sem apagar nada. O site passa a mostrar "Em breve".
- **Excluir** apaga a edição, as categorias e os votos dela. A edição ativa não pode ser excluída.

> **Atenção:** excluir um jogo, uma categoria ou uma edição apaga também os votos ligados a eles, e não dá para desfazer. A confirmação mostra quantos votos serão perdidos. Antes, baixe o CSV se quiser guardar o resultado.

## Deixar com a sua cara

| Onde | O que muda |
|---|---|
| **Identidade visual** | nome do site, cor principal e logotipo |
| **Visão geral** → **Editar** (na edição) | cor do título (o nome da edição no topo do site), imagem do topo e cor do banner (usada quando não há imagem) de qualquer edição, inclusive a ativa |
| **Categorias** → **Editar** → **Aparência** | cor, miniatura e fundo de cada categoria |

Uma prévia mostra o resultado antes de salvar. **Restaurar padrão** volta ao visual original.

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
