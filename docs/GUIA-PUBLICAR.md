# Guia de publicação: o seu próprio site de votação

Este guia é para quem **não programa**. Você não vai instalar nada nem usar terminal: só criar contas, copiar e colar. Reserve cerca de uma hora.

Os sites citados aqui mudam de aparência de vez em quando. Se um botão tiver um nome um pouco diferente, procure o mais parecido.

## Antes de começar

Você vai precisar de:

- uma **conta Google** (a que você vai usar para administrar o site);
- um bloco de notas aberto, para guardar o que for copiando.

Vai criar quatro coisas gratuitas:

| Serviço | Para que serve |
|---|---|
| GitHub | guarda a sua cópia do programa |
| Neon | guarda os dados (jogos, categorias e votos) |
| Vercel | coloca o site na internet |
| Google Cloud | permite entrar com a conta Google |

> **Cuidado com as senhas.** Alguns textos que você vai copiar são secretos, como se fossem senhas. Não os envie para ninguém, nem em print de tela. Ao terminar, apague o bloco de notas ou guarde-o num lugar seguro.

---

## Passo 1: fazer a sua cópia do programa (GitHub)

1. Crie uma conta em <https://github.com>.
2. Abra <https://github.com/lucasbsp/fulano-awards>.
3. Clique em **Fork**, no alto da página, e depois em **Create fork**.

**Deu certo se:** a página mostra `seu-usuario/fulano-awards`.

## Passo 2: criar o banco de dados (Neon)

1. Crie uma conta em <https://neon.com>.
2. Crie um projeto:
   - **Project name:** `fulano-awards`
   - **Region:** São Paulo (`AWS South America East 1`), ou a mais perto de você
   - **Postgres database:** ligado
   - **Better Auth:** **desligado**. O site já tem o próprio login.
3. Depois de criado, clique em **Connect**.
4. Deixe **Connection pooling** ligado e copie o endereço com o botão de copiar.

Ele começa com `postgresql://` e tem `-pooler` no meio. Cole no bloco de notas com o nome **DATABASE_URL**. É secreto.

> Se o texto copiado começar com a palavra `psql` ou vier entre aspas, apague a palavra e as aspas. Fica só o que começa com `postgresql://`.

Você **não** precisa criar tabelas: o site faz isso sozinho no passo 4.

## Passo 3: preparar mais duas informações

Anote no bloco de notas:

- **AUTH_SECRET:** uma sequência aleatória longa, com pelo menos 40 letras e números. Use o gerador de senhas do seu navegador ou gerenciador de senhas. É secreta, e você não precisa decorá-la.
- **ADMIN_EMAILS:** o e-mail da conta Google que vai administrar o site. Para mais de uma pessoa, separe por vírgula: `voce@gmail.com,outra.pessoa@gmail.com`

## Passo 4: colocar o site no ar (Vercel)

1. Em <https://vercel.com>, escolha **Continue with GitHub**. Se perguntar o plano, escolha **Hobby** (gratuito). Ignore ofertas de teste do plano Pro.
2. Clique em **Add New** → **Project**.
3. Se aparecer **Install**, clique. Na janela do GitHub, escolha **Only select repositories**, marque `fulano-awards` e confirme.
4. Na linha do `fulano-awards`, clique em **Import**. Não mude os comandos nem o framework.
5. Antes de publicar, abra **Environment Variables** e cadastre as três. O nome vai em **Key** e o conteúdo em **Value**:

   | Key | Value | Tipo, se a tela perguntar |
   |---|---|---|
   | `DATABASE_URL` | o endereço do Neon (passo 2) | Secret |
   | `AUTH_SECRET` | a sequência aleatória (passo 3) | Secret |
   | `ADMIN_EMAILS` | os e-mails dos administradores (passo 3) | Config |

6. Clique em **Deploy** (ou **Create Project** e depois **Deploy**).

> Se a Vercel sugerir adicionar a integração **Neon**, **não clique em Add**. Você já criou o seu banco.

Espere alguns minutos.

**Deu certo se:** aparece a confirmação de publicação e, ao abrir o site, há uma faixa colorida com **"Em breve"**.

Agora:

7. Na página do projeto, em **Domains**, copie o endereço curto do site, parecido com `https://fulano-awards.vercel.app`. Anote como **endereço do site**.
8. Abra **Settings** → **Functions** → **Function Region** e troque a região para **São Paulo (gru1)**, ou a mais perto do seu banco:
   1. **desmarque a região que já vem selecionada**;
   2. marque a nova;
   3. clique em **Save**. Enquanto houver outra região marcada, a Vercel não deixa salvar.

   A troca vale a partir da próxima publicação, que você fará no passo 7.

## Passo 5: criar o lugar das imagens (Vercel Blob)

Sem este passo, o site funciona, mas você não consegue **enviar** imagens do computador.

1. No projeto da Vercel, abra **Storage**.
2. Clique em **Create Database** (apesar do nome, é por aqui).
3. Escolha **Blob**, com acesso **Public**, dê um nome e crie.
4. Conecte ao seu projeto, se perguntar.

**Deu certo se:** em **Settings** → **Environment Variables** apareceu `BLOB_STORE_ID` ou `BLOB_READ_WRITE_TOKEN`.

## Passo 6: ligar o login com Google

Nos endereços abaixo, troque `SEU-SITE.vercel.app` pelo endereço anotado no passo 4. **Sem barra no final.**

### 6.1 Criar o projeto

1. Acesse <https://console.cloud.google.com> e crie um projeto chamado `fulano-awards`.
2. **Selecione o projeto que você acabou de criar.** O Google não troca sozinho: clique no nome do projeto, no alto da tela, e escolha `fulano-awards` (ou use **Select project** no aviso de criação). Antes de continuar, confira que é esse nome que aparece no topo.
3. Na busca do topo, procure **Google Auth Platform** e clique para começar.
4. Preencha:
   - **App name:** o nome do seu site
   - **User support email:** o seu e-mail
   - **Audience:** **External**
   - **Contact information:** o seu e-mail

### 6.2 Página Branding

Abra **Branding** e preencha:

| Campo | Valor |
|---|---|
| Application home page | `https://SEU-SITE.vercel.app` |
| Application privacy policy link | `https://SEU-SITE.vercel.app/privacidade` |
| Authorized domains | `SEU-SITE.vercel.app` |

Deixe o **logo em branco** (enviar um pode exigir uma análise do Google) e salve.

### 6.3 Criar o acesso

1. Abra **Clients** → **Create client**.
2. No campo **Application type**, escolha **Web application**.
3. No campo **Name**, escreva `fulano-awards`.
4. Em **Authorized JavaScript origins**, clique em **Add URI** e cole:

   ```
   https://SEU-SITE.vercel.app
   ```

5. Em **Authorized redirect URIs**, clique em **Add URI** e cole:

   ```
   https://SEU-SITE.vercel.app/api/auth/callback/google
   ```

6. Deixe desmarcada a opção sobre agente de IA, se aparecer, e clique em **Create**.
7. **Copie agora** o **Client ID** e o **Client secret**. O segredo pode não aparecer de novo.

### 6.4 Liberar para todo mundo

Abra **Audience** e clique em **Publish app**, até o status ficar **In production**.

> Enquanto o status for **Testing**, só entram os e-mails cadastrados em **Test users**. Se o botão **Publish app** estiver apagado, falta preencher algo na página **Branding**.

## Passo 7: avisar a Vercel e publicar de novo

1. Na Vercel, abra **Settings** → **Environment Variables** e adicione:

   | Key | Value | Tipo |
   |---|---|---|
   | `AUTH_GOOGLE_ID` | o Client ID | Secret |
   | `AUTH_GOOGLE_SECRET` | o Client secret | Secret |

2. Abra **Deployments**, clique nos **três pontos** do mais recente e escolha **Redeploy**.

Sempre que mudar uma dessas informações na Vercel, repita o **Redeploy**: sem ele, a mudança não vale.

## Passo 8: primeiro acesso

1. Abra o seu site e clique em **Entrar** → **Continuar com o Google**.
2. Use um dos e-mails que você colocou em `ADMIN_EMAILS`.

**Deu certo se:** aparece o botão **Painel** no alto da tela.

3. No painel, abra **Privacidade**, preencha o **E-mail de contato** e salve. Ele aparece publicamente, então use um endereço que possa ser divulgado.

Pronto. Agora siga o [Guia do painel](GUIA-PAINEL.md) para criar a edição, as categorias e os jogos.

---

## Trocar ou adicionar administradores

1. Na Vercel, em **Settings** → **Environment Variables**, edite `ADMIN_EMAILS` com a lista **completa**, separada por vírgula.
2. Faça o **Redeploy** (passo 7).

Se a variável tiver sido criada como **Secret** e não deixar editar o tipo, remova e crie de novo como **Config**.

Todo administrador pode tudo, inclusive apagar edições e votos.

## Receber atualizações do programa

1. No GitHub, abra a sua cópia (`seu-usuario/fulano-awards`).
2. Se aparecer **Sync fork**, clique e escolha **Update branch**.
3. Antes de atualizar, leia o [CHANGELOG](../CHANGELOG.md): se a versão nova for de número maior (por exemplo, de 1.x para 2.0), ele avisa o que exige atenção.

A Vercel publica a versão nova sozinha e atualiza o banco quando precisar. Seus dados continuam. Se você alterou o programa na sua cópia, não use opções que descartam alterações.

## Deu errado?

| O que acontece | O que conferir |
|---|---|
| A publicação na Vercel falha com "Banco:" na mensagem | A `DATABASE_URL` está faltando ou foi colada errada. Corrija e faça o Redeploy. |
| O site abre com erro em todas as páginas | `DATABASE_URL` e `AUTH_SECRET` |
| Não aparece o botão **Continuar com o Google** | `AUTH_GOOGLE_ID` está cadastrada? Fez o Redeploy? |
| Erro `redirect_uri_mismatch` ao entrar | O endereço em **Authorized redirect URIs** precisa ser idêntico ao do site e terminar em `/api/auth/callback/google`. Depois de corrigir, espere alguns minutos. |
| Só você consegue entrar | O app do Google ainda está em **Testing** (passo 6.4) |
| Não aparece o botão **Painel** | O e-mail usado está em `ADMIN_EMAILS`? Fez o Redeploy? |
| Não consigo enviar imagens | Passo 5, e depois Redeploy |

Se a publicação falhar, abra o registro do deploy na Vercel e leia as últimas linhas. Ao pedir ajuda, **apague senhas e endereços de banco** antes de enviar.
