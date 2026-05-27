# Controle de Gastos - Netlify + Banco de Dados

Aplicação web responsiva para controle financeiro mensal, com login, dashboard e banco Postgres.

## Login inicial

- Usuário padrão: `Douglas`
- Senha padrão: `021292`

Você pode trocar esses dados nas variáveis de ambiente da Netlify.

## Forma correta de publicar

Esta versão usa **Netlify Functions** e dependências Node.js. Por isso, o jeito mais confiável é publicar via **GitHub conectado à Netlify** ou via **Netlify CLI**.

### Opção recomendada: GitHub + Netlify

1. Crie um repositório no GitHub.
2. Envie todos os arquivos deste projeto para a raiz do repositório. O arquivo `netlify.toml` precisa ficar na raiz.
3. Na Netlify, vá em **Add new project** > **Import an existing project**.
4. Escolha o repositório.
5. A Netlify deve detectar o arquivo `netlify.toml` automaticamente.
6. Confira as configurações:
   - Build command: `npm run build`
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
7. Adicione as variáveis de ambiente antes de fazer o deploy final.

### Opção alternativa: Netlify CLI

No terminal, dentro da pasta do projeto:

```bash
npm install
npx netlify login
npx netlify init
npx netlify deploy --prod
```

## Variáveis de ambiente obrigatórias

Na Netlify, abra o site e acesse:

**Site configuration** ou **Site settings** > **Build & deploy** > **Environment** > **Environment variables**

Crie estas variáveis:

```env
DATABASE_URL=sua_url_postgres_aqui
SESSION_SECRET=gere-uma-frase-grande-aleatoria
APP_USERNAME=Douglas
APP_PASSWORD=021292
```

Depois clique em **Save** e faça **Deploy again**.

## Banco de dados

A aplicação usa Postgres. Você pode usar:

- Netlify Database, se ele fornecer uma connection string Postgres.
- Neon Postgres.
- Supabase Postgres.
- Railway Postgres.
- Qualquer Postgres externo com URL de conexão.

A URL normalmente tem este formato:

```txt
postgresql://usuario:senha@host:5432/banco?sslmode=require
```

Cole essa URL na variável `DATABASE_URL`.

## Como consultar outros meses

O painel abre automaticamente no mês atual. No topo do dashboard existe o seletor de mês. Ao escolher outro mês, os cards, gráficos e histórico passam a mostrar os dados daquele mês.

## Tabelas

O sistema cria automaticamente as tabelas no primeiro uso. O arquivo `schema.sql` também está incluído caso você queira criar manualmente.

## Observação sobre deploy manual por ZIP/arrastar e soltar

O deploy manual da Netlify é ótimo para site estático simples, mas esta versão usa Functions e dependências. Para evitar erro 404 ou API quebrada, prefira GitHub conectado à Netlify ou Netlify CLI.

## Atualizacao mobile/iPhone

Esta versao inclui melhorias para uso no Safari do iPhone:

- Graficos com altura fixa e menor em telas pequenas.
- Historico em formato de cards no mobile, sem tabela lateral.
- Botoes Editar e Excluir sempre visiveis no card do gasto.
- Inputs com tamanho adequado para evitar zoom automatico do Safari.
- Ajustes de safe area para iPhones com notch.

Depois de subir esta versao para o GitHub, faca novo deploy na Netlify. Nao e necessario alterar as variaveis de ambiente se a versao anterior ja estava funcionando.
