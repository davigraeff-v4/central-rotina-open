# Central Rotina

Uma central pessoal de operação que reúne **tarefas, agenda, e-mails e as tarefas do Ekyte** em uma única visão diária: o que fazer agora, o que acompanhar e o que não pode ser esquecido.

Cada pessoa roda a **sua própria instância**, conectada ao **seu** Google e ao **seu** Ekyte. Não há servidor central, cadastro de usuários nem compartilhamento de dados entre instâncias.

## O que tem

| Área | O que faz | Fonte |
| --- | --- | --- |
| **Hoje** | Prioridades, reuniões, pendências e alertas do dia | Tudo |
| **Minhas tarefas** | Dia/semana/mês, cards arrastáveis | Central |
| **Agenda** | Reuniões e agendamentos | Google Agenda |
| **Caixa de entrada** | Leitura e triagem de mensagens (pode marcar como lida) | Gmail |
| **Rotinas** | Tarefas recorrentes (dias úteis, dias da semana, dia do mês) | Central |
| **Ekyte** | Suas tarefas ativas | Ekyte (MCP) |
| **Coordenação / Relatórios** | Prazos, acompanhamentos e indicadores | Central |
| **Reuniões** *(opcional)* | Resume transcrições e gera ata e checklist | Gemini |

Documentos do Drive são lidos apenas em modo leitura (metadados).

## Como instalar (do zero)

Pré-requisitos: Node.js 22+, npm, uma conta Google e acesso ao Ekyte.

```bash
git clone https://github.com/<seu-usuario>/central-rotina.git
cd central-rotina
npm install
cp .env.example .env.local
```

Preencha o `.env.local` seguindo as duas seções abaixo, e rode:

```bash
npm run dev
```

Abra <http://localhost:3000>, clique em **Continuar com Google** e pronto.

### 1. Configurando o Google

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie um projeto (ou use um existente).
2. Em **APIs e serviços → Biblioteca**, ative: **Google Calendar API**, **Gmail API** e **Google Drive API**.
3. Em **APIs e serviços → Tela de consentimento OAuth**, configure o app (tipo *Externo* para contas pessoais; *Interno* se for Google Workspace e só sua organização usar). Adicione os escopos:
   - `.../auth/calendar.readonly`
   - `.../auth/gmail.modify`
   - `.../auth/drive.metadata.readonly`
   - `openid`, `email`, `profile`
4. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha **Aplicativo da Web** e cadastre as URIs de redirecionamento:
   - `http://localhost:3000/api/google/oauth/callback` (desenvolvimento)
   - `https://SEU-DOMINIO/api/google/oauth/callback` (produção)
5. Copie o ID e o secret para o `.env.local`:

   ```env
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/oauth/callback
   ALLOWED_GOOGLE_EMAILS=voce@gmail.com
   ```

> **Atenção:** enquanto o app estiver em modo *Teste* na tela de consentimento, o Google expira o acesso a cada 7 dias e você precisa reconectar. Para uso pessoal, publique o app (*Em produção*): ele continua "não verificado", mas funciona normalmente para você, com um aviso na primeira autorização.

`ALLOWED_GOOGLE_EMAILS` é a lista (separada por vírgulas) de quem pode entrar. **Em produção ela é obrigatória** — sem ela, ninguém consegue logar, para que ninguém que descubra a URL assuma a sua instância.

### 2. Conectando o Ekyte

A Central fala com o Ekyte pelo **MCP do Ekyte** (Model Context Protocol).

1. Obtenha a URL do servidor MCP da sua conta no Ekyte. Ela já carrega o seu token de acesso, então **trate-a como senha**: nunca a publique nem a versione.
2. Coloque no `.env.local`:

   ```env
   EKYTE_MCP_URL=https://...
   ```

3. `EKYTE_USER_ID` é opcional: se estiver vazio, a Central descobre o seu usuário automaticamente pelo token do MCP. Só preencha se quiser forçar outro usuário.

Confira em **Configurações** (ícone de engrenagem no menu): o Ekyte e os três serviços Google devem aparecer como conectados.

## Onde ficam os dados

- **Desenvolvimento** (sem `DATABASE_URL`): arquivos em `.data/` (já ignorada pelo Git).
- **Produção**: Postgres, via `DATABASE_URL` (testado com [Neon](https://neon.tech)). As tabelas são criadas automaticamente na primeira execução.
- Os tokens do Google são **criptografados** (AES-256-GCM) com `TOKEN_ENCRYPTION_KEY` antes de gravar.

## Publicando (Vercel + Neon)

1. Crie um banco Postgres (Neon) e copie a connection string.
2. Gere o segredo: `openssl rand -base64 32`.
3. Importe o repositório na [Vercel](https://vercel.com) e defina as variáveis de ambiente: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (com o domínio final), `ALLOWED_GOOGLE_EMAILS`, `EKYTE_MCP_URL`, `DATABASE_URL`, `TOKEN_ENCRYPTION_KEY`.
4. Cadastre a URI `https://SEU-DOMINIO/api/google/oauth/callback` no cliente OAuth do Google.

Se quiser rodar em outro lugar, é um app Next.js comum: `npm run build && npm start`.

## Automação de reuniões (opcional)

Resume transcrições de reuniões com o Gemini, gera ata para o cliente e checklist interno, e liga cada reunião ao evento da Agenda. Para ativar, defina:

```env
GEMINI_API_KEY=...          # https://aistudio.google.com/apikey
CRON_SECRET=...             # a Vercel envia no cron diário (vercel.json)
MEETING_WEBHOOK_SECRET=...  # mínimo 32 caracteres, para o webhook externo
```

O webhook `POST /api/webhooks/meeting-transcripts` exige `Authorization: Bearer <MEETING_WEBHOOK_SECRET>` e aceita JSON de até 500 KB. Sem `GEMINI_API_KEY`, essa parte simplesmente não funciona; o restante da Central não depende dela.

## Desenvolvimento

```bash
npm run dev    # servidor local
npm run lint
npm test
npm run build
```

Stack: Next.js (App Router), React, TypeScript, Tailwind CSS, Postgres (Neon), Model Context Protocol.

## Segurança

- Nunca versione `.env*`, `.data/` ou arquivos `client_secret*.json` (já estão no `.gitignore`).
- A sessão é um cookie assinado (HMAC) com `TOKEN_ENCRYPTION_KEY`; todas as rotas, exceto o login e os webhooks autenticados por segredo, exigem sessão.
- Encontrou uma vulnerabilidade? Abra uma *security advisory* privada no GitHub em vez de uma issue pública.

## Licença

[MIT](LICENSE)
