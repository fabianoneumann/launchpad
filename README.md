# Launchpad

Template opinativo de monorepo para SaaS — API Fastify + Prisma e painel admin prontos, com estrutura sugerida para o frontend web.

## Estrutura

```
launchpad/
├── apps/
│   ├── api/        ← Backend Node.js + Fastify + Prisma
│   ├── admin/      ← Frontend React + Vite (painel admin)
│   └── web/        ← Não scaffoldado — estrutura sugerida: Next.js + App Router
├── packages/
│   ├── eslint-config/ ← Configuração ESLint compartilhada
│   ├── shared-types/  ← Tipos TypeScript compartilhados
│   └── ui/            ← Design system compartilhado
└── design/
    ├── design-system/ ← Especificação do DS (tokens, guidelines); ver README na pasta
    └── brand/         ← Ativos e diretrizes de marca (logos, paleta, PDFs leves)
```

## Tecnologias

- **Backend:** Node.js, TypeScript, Fastify, Prisma, JWT, Zod
- **Frontend:** React, Vite, TanStack Query, shadcn/ui, Tailwind CSS
- **Banco de Dados:** PostgreSQL
- **Gerenciamento:** pnpm workspaces + Turborepo
- **Deploy:** Vercel (frontend) + Render (backend)

## Primeiros passos

Siga esta sequência para ter o projeto rodando na sua máquina:

**Pré-requisitos manuais (antes de tudo):**
- Crie uma conta no [GitHub](https://github.com) caso não tenha
- Instale o [Git](https://git-scm.com) caso não tenha
- Instale o [Docker Desktop](https://www.docker.com/products/docker-desktop) e certifique-se de que está rodando
- Instale o [Claude Code](https://claude.ai/code) caso não tenha
- Crie uma conta no [Resend](https://resend.com) e gere uma API key em **API Keys**

> Node.js e pnpm não precisam ser instalados manualmente — o agente instala automaticamente como parte do setup.

**Fluxo de setup:**

1. Crie seu repositório a partir deste template no GitHub (botão **"Use this template"**)
2. Clone seu repositório e abra a pasta no Claude Code
3. Peça ao agente: _"Leia o README e configure o projeto"_ — ele instala Node.js, pnpm e dependências, cria os arquivos `.env`, sobe o banco, roda as migrations e configura o upstream do template
5. Preencha manualmente as variáveis que só você conhece em `apps/api/.env`:
   - `RESEND_API_KEY` — sua API key gerada no Resend
   - `JWT_SECRET` — qualquer string longa e aleatória (ex: resultado de `openssl rand -hex 32`)
6. Peça ao agente para iniciar o projeto: _"Suba o banco e inicie os apps"_
7. Peça ao agente para rodar os testes e confirmar que tudo está funcionando
8. Faça sua primeira modificação

## Usando como template

Este repositório está marcado como **GitHub Template**. Para criar um novo projeto a partir dele:

1. Clique em **"Use this template"** → **"Create a new repository"**
2. Escolha nome, visibilidade (pode ser privado) e crie o repositório
3. Clone o repositório criado na sua máquina e siga o setup abaixo

> Usar "Use this template" cria um repositório independente, sem vínculo de fork com este projeto.

## Depois de criar o seu repositório

O botão "Use this template" copia os arquivos, e não copia as regras nem as opções do repositório. Uma vez, no seu:

```bash
# 1. Os hooks do git, uma vez por clone
python .githooks/hooks.py instalar

```

O processo não pede rótulo novo: usa o `bug`, que todo repositório já tem, e o `dependencies`, que o Dependabot cria. A prioridade é a ordem da issue dentro da milestone (`knowledge/metadados.md`).

2. **O seu repositório no lugar do modelo:** troque `fabianoneumann/launchpad` pelo seu `dono/repositório` no `CLAUDE.md`, no `onboarding/index.html` e no `knowledge/metadados.md` (a seção "Recebendo atualizações do template", abaixo, continua apontando para o modelo).
3. **O Dependabot:** nas configurações do repositório, na parte de segurança, ligue os alertas do Dependabot e as atualizações de segurança. O `.github/dependabot.yml` já limita os PRs aos de segurança.
4. **A tag que não se move:** em Settings → Rules → Rulesets, crie uma regra de tag para `v*` que restrinja atualizar e apagar. Se o seu plano não oferecer a regra, vale a linha escrita em `knowledge/versao-e-dependencias.md`.
5. **O reset do banco pelo agente:** a autorização para o agente zerar o banco local de desenvolvimento sem pedir a cada vez vale no modelo, e não desce ao seu projeto. Ela só vale depois que você a confirmar por escrito em `knowledge/migracoes.md`; até lá, o agente pede a cada execução.
6. **A licença:** o `LICENSE` vem junto na cópia e cobre só o que veio do modelo. O que você escrever é seu, com a licença que quiser. Renomeie-o para `LICENSE-launchpad`, para ninguém ler a licença do modelo como se fosse a do seu produto, e guarde o texto: manter o aviso é a condição da MIT.

Quem chega ao projeto abre o `onboarding/index.html` no navegador. O que dá para construir em cima da base está em [`blueprints/`](./blueprints/README.md).

## Pré-requisitos

- **Git** — para clonar o repositório
- **Docker Desktop** — para o banco de dados PostgreSQL em desenvolvimento (deve estar rodando)
- **Node.js** ≥ 22 — instalado automaticamente pelo agente se não estiver presente
- **pnpm** — na versão do campo `packageManager` do `package.json`, pelo `corepack enable` (vem com o Node)
- **Python** ≥ 3.9 — as travas do fluxo e os scripts do CI são em Python, só com a biblioteca padrão
- **GitHub CLI (`gh`)** — o fluxo por issue abre e fecha issue e PR por ele
- **Conta no Resend** — serviço de e-mail transacional usado no cadastro ([resend.com](https://resend.com))

## Setup inicial

```bash
# 1. Instalar dependências — SEMPRE na raiz do monorepo
# Nunca rodar pnpm install dentro de uma app individual (quebra o workspace)
pnpm install

# 2. Configurar variáveis de ambiente
# Cada app tem um .env.example — copie e preencha antes de rodar
cp apps/api/.env.example apps/api/.env
cp apps/admin/.env.example apps/admin/.env

# 3. Preencher a variável RESEND_API_KEY em apps/api/.env
# Gere sua API key em: https://resend.com/api-keys
# Exemplo: RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx

# 4. Subir o banco de dados
docker compose -f apps/api/docker-compose.yml up -d

# 5. Rodar as migrations
pnpm --filter api db:deploy

# 6. Popular o banco com dados iniciais
pnpm --filter api exec prisma db seed
```

## Desenvolvimento

```bash
# Rodar todos os apps em paralelo
pnpm dev

# Rodar app específico
pnpm --filter api dev
pnpm --filter admin dev

# Inspecionar o banco via UI (Prisma Studio — abre no navegador)
pnpm --filter api db:studio

# Recriar o seed (apaga e repopula os dados de desenvolvimento)
pnpm --filter api exec prisma db seed
```

## Recebendo atualizações do template

Este projeto foi criado a partir de um template do GitHub. Diferente de um fork, não há vínculo automático com o repositório de origem — atualizações publicadas no template original não chegam automaticamente.

Para configurar o upstream:

```bash
git remote add upstream https://github.com/fabianoneumann/launchpad.git
git remote set-url --push upstream no_push
```

Para verificar a configuração:

```bash
git remote -v
# origin    https://github.com/SEU_USUARIO/SEU_REPO.git (fetch)
# origin    https://github.com/SEU_USUARIO/SEU_REPO.git (push)
# upstream  https://github.com/fabianoneumann/launchpad.git (fetch)
# upstream  no_push (push)
```

Para baixar atualizações quando disponíveis:

```bash
git fetch upstream
git merge upstream/main
```

## Testes

> O banco de dados (Docker) deve estar rodando antes de executar os testes E2E.

```bash
# Testar todos os apps
pnpm test

# Testar app específico
pnpm --filter api test
```

## Qualidade de código

```bash
# Lint em todos os apps
pnpm lint

# Lint em app específico
pnpm --filter api lint

# Verificar formatação (sem alterar arquivos)
pnpm format:check

# Aplicar formatação
pnpm --filter api format
```

## Build

```bash
# Build de todos os apps
pnpm build

# Build de app específico
pnpm --filter api build
```

## GitHub CLI

O [GitHub CLI](https://cli.github.com) (`gh`) permite que agentes de IA interajam com o GitHub (issues, pull requests, releases) diretamente pelo terminal, de forma mais eficiente do que via MCP server.

Verifique se está instalado:

```bash
gh --version
```

Se não estiver, instale:

```bash
# macOS
brew install gh

# Windows
winget install --id GitHub.cli

# Linux (Debian/Ubuntu)
sudo apt install gh
```

Após instalar, autentique:

```bash
gh auth login
```

## Licença

O Launchpad está sob a licença [MIT](./LICENSE): use, mude e venda o que fizer com ele, mantendo o aviso de autoria. O material de terceiros que vem junto segue a licença de quem o fez:

| O quê | De quem | Licença |
|---|---|---|
| `.agents/skills/frontend-design` e `.agents/skills/skill-creator` | Anthropic | Apache 2.0, com o texto em cada pasta |
| `.agents/skills/playwright-cli` | Microsoft | Apache 2.0, o mesmo texto das duas acima |
| `.agents/skills/stripe-best-practices` | Copyright (c) 2024–2025 Stripe | MIT |
| `apps/admin/src/components/ui` (com as mudanças listadas em `ALTERADOS.md`) | Copyright (c) 2023 shadcn | MIT |
| `onboarding/diagramas/elk.bundled.js` | ELK (Eclipse Foundation) | EPL 2.0, com o texto em `elk-LICENSE.md` |
