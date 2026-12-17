# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Projeto

Monorepo Turborepo com dois apps e uma pasta reservada:
- `apps/api` — Fastify 5 + Prisma 7 (backend)
- `apps/admin` — React 19 + Vite + TanStack Router (painel administrativo)
- `apps/web` — pasta reservada ao site público, ainda vazia (sugestão: Next.js + App Router; ver os patterns com sufixo `-web` em `knowledge/`)

**Gerenciador de pacotes**: pnpm 9. Sempre instale dependências na raiz — nunca dentro dos apps individualmente.
**Repositório do modelo**: `fabianoneumann/launchpad`. O seu, criado a partir dele, tem outro dono e outro nome: troque esta linha.

## Stack e comandos

A stack é Node 22+, TypeScript, pnpm 9 e Turborepo; Fastify 5 e Prisma 7 na api; React 19 e Vite no admin; Vitest e Prettier (o detalhe em `knowledge/architecture/`).

- `pnpm install`: instala as dependências.
- `pnpm format` e `pnpm format:check`: formata, e confere o formato.
- `pnpm lint && pnpm typecheck`: o lint.
- `pnpm test`: os testes.
- `pnpm build`: o smoke, que roda em todo PR.
- `pnpm --filter api db:deploy && pnpm --filter api db:check`: as migrações, do zero, num banco descartável do CI, e o schema contra o banco migrado.
- `pnpm test:e2e`: a bateria da `api`, com o banco no ar (`docker compose up -d` em `apps/api`), antes de cada versão. A do `admin` (`pnpm test:e2e:admin`, Playwright) **zera o banco** do `DATABASE_URL` antes de rodar: só com banco de desenvolvimento. Enquanto nenhum banco do projeto tem dado de cliente, o agente roda o reset sem pedir a cada vez, só contra o Postgres em Docker da própria máquina e nunca contra endereço remoto; a autorização cai, banco por banco, quando ele recebe dado real (as condições em `knowledge/migracoes.md`).
- `python .githooks/hooks.py instalar`: liga os hooks do git neste clone, uma vez por clone.

## Comandos por app

### Testes
```bash
# API — Vitest
pnpm --filter api test            # Unitários e integração
pnpm --filter api test:e2e        # E2E (Vitest + Supertest) — requer Docker rodando

# Admin — Vitest + Playwright
pnpm --filter admin test          # Vitest (jsdom)
pnpm --filter admin test:e2e      # Playwright — zera o banco do DATABASE_URL antes de rodar
```

### Banco de dados
```bash
pnpm --filter api db:draft --name <nome>   # Cria a migration SEM aplicar: ler o SQL inteiro antes
pnpm --filter api db:migrate               # Aplica as pendentes no banco de desenvolvimento
```

**Toda mudança de schema segue `knowledge/migracoes.md`:** a migration nasce sem aplicar e se lê antes (renomear campo gera `DROP` e `ADD`, e o dado se perde); a que já entrou no `main` não se edita. O `db:push` fica fora do caminho.

> Referência completa (watch, coverage, e2e:ui, studio, etc.): `knowledge/commands/reference.md`

## Regras do projeto

- **Não inventar.** O que se afirma sobre o sistema vem do código ou da base. Sem fonte, vira item do campo "A decidir" da issue.
- **A base validada antes do commit.** O agente só commita o que muda em `knowledge/` ou em `onboarding/` depois de a pessoa ler o texto e dizer ok na conversa. A pessoa pode delegar essa leitura, por escrito, na base (em `knowledge/plano.md`, ou na página de direção do projeto, quando ele tem uma): então o texto entra conferido por um agente que não o escreveu, e o PR diz que foi assim. Não há trava no hook: a regra é esta linha.
- **Knowledge-in-the-loop.** A entrega que contraria a base corrige a base na mesma entrega, e isso entra no "Pronto quando".
- **Decisão de arquitetura ou de ferramental** vira ADR em `knowledge/decisions/NNN-slug.md`, pelo `000-modelo.md`.
- **Pastas em inglês,** conteúdo em português.
- **Sem credencial no repositório.** Ela fica no `.env` local, e o `.env.example` vai sem valor real.
- **Sem caminho absoluto.** Outro repositório se cita pelo nome.
- **Teto de ~150 linhas** por arquivo markdown, menos o `knowledge/log.md` e o `knowledge/index.md`.
- **Este arquivo não deriva do repositório.** Os caminhos e os comandos citados aqui existem, e os passos do CI são os que a "Stack e comandos" lista; o CI confere, pelo `.github/scripts/conferir_base.py`, junto com as páginas do `knowledge/index.md`.

## Base de conhecimento

Antes de qualquer tarefa de implementação, leia `knowledge/index.md`.

- Backend (apps/api): leia `knowledge/architecture/api.md`
- Frontend admin (apps/admin): leia `knowledge/architecture/admin.md`
- Frontend web (apps/web — ao implementar): consulte os patterns em `knowledge/patterns/` com sufixo `-web`
- Skills disponíveis: consulte `knowledge/skills/when-to-use.md`
- Configuração do Claude Code: leia `knowledge/tooling/claude-code.md`
- Processo (issue, PR, versão): leia `knowledge/processo.md`, `knowledge/metadados.md` e `knowledge/versao-e-dependencias.md`
- Travas do fluxo (`.claude/hooks/`, `.githooks/`): leia `knowledge/travas.md`
- Quem chega ao projeto: `onboarding/index.html`, no navegador
- Plantas do que dá para construir em cima da base: `blueprints/`

## Manutenção do knowledge/

**Ao finalizar qualquer tarefa de implementação, antes de commitar:** verifique se algum gatilho abaixo foi ativado.

- Novo padrão ou exceção válida → adicionar em `knowledge/patterns/` no arquivo relevante
- Lib nova instalada + documentação consultada → adicionar em `knowledge/patterns/` no arquivo relevante
- Armadilha de comando encontrada → adicionar em `knowledge/commands/known-issues.md`
- Decisão arquitetural significativa → criar ADR numerado em `knowledge/decisions/`
- Regra de negócio nova ou corrigida → adicionar em `knowledge/domain/` no arquivo relevante
- Contradição entre knowledge/ e código/issue identificada → corrigir o arquivo afetado e verificar arquivos relacionados na mesma operação
- Configuração ou comportamento do Claude Code → atualizar `knowledge/tooling/claude-code.md`
- Análise gerada que respondeu pergunta recorrente ou levaria mais de uma sessão para reproduzir → arquivar em `knowledge/analysis/` (não deixar no histórico do chat)

**Cascata obrigatória:** ao escrever em qualquer arquivo de `knowledge/`, se o conteúdo adicionado altera o critério de leitura do arquivo, atualizar `knowledge/index.md` na mesma operação.

- Arquivo que passa do teto de linhas se divide em um mais específico.
- Padrão arquitetural da base: ver `knowledge/llm-wiki.md` (índice, schema, operações de lint)

### Lint — quando fazer

Varrer `knowledge/` buscando contradições, entradas obsoletas e versões desatualizadas após:
- Upgrade de lib ou framework
- Nova ADR criada
- Mudança que afetou mais de um app simultaneamente

## Convenções

### Commits
Conventional Commits em inglês:
```
feat(api): description of the feature
fix(admin): description of the fix
chore(design): design adjustment
```
Scope = name of the app (`api`, `admin`, `web`, `design`). O `Closes #N` vai no corpo do PR, e o merge por squash o leva ao commit do `main`.

### Código
- Prettier: `printWidth=100`, 2 espaços, trailing commas, LF.
- ESLint via `packages/eslint-config` — não crie configs ESLint locais nos apps.
- TypeScript estrito em todos os apps.

## Variáveis de ambiente

Copie os arquivos de exemplo antes de rodar localmente:
```bash
cp apps/api/.env.example apps/api/.env
cp apps/admin/.env.example apps/admin/.env
```

Variáveis críticas da API: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `RESEND_API_KEY`, credenciais `R2_*` (Cloudflare R2 para uploads de imagens).

## Observações

- `packages/ui` está reservado (só um `README.md`); cada app instala shadcn/ui independentemente. No admin, a aparência segue três camadas (tokens e variáveis do tema; componentes do projeto; variante no próprio arquivo de `apps/admin/src/components/ui/`, listado no `ALTERADOS.md` de lá e atualizado com `add --diff`, nunca `--overwrite`): `knowledge/decisions/005-aparencia-em-tres-camadas.md`.

## O fluxo por issue, nesta ordem

O porquê de cada passo está em `knowledge/processo.md`. Aqui fica a sequência, que é o que se esquece.

1. **Discussão inicial:** confrontar a spec com o código e a base de hoje. Fica pronta quando dá para escrever o plano sem adivinhar.
2. **Plano** a partir da issue, e o aceite da pessoa.
3. **Branch `<issue>-<tema>`** a partir de `main`, numa worktree.
4. **Implementar.**
5. **`/code-review`** sobre a branch.
6. **Validação da entrega** contra o "Pronto quando", com a exploratória, antes do PR.
7. **Sincronizar com `main`** (`git fetch` e `git merge origin/main`), fazer o push e abrir o PR com `Closes #N` (ou `Refs #N`, numa etapa) e o modelo preenchido.
8. **Marcar as divergências** no PR e ajustar as issues relacionadas. Se `main` andou, sincronizar de novo. O **merge é por squash, e quem o faz é o agente**, sem a pessoa autorizar cada um, quando duas portas estão cumpridas: a conferência independente (um agente que não construiu confere a entrega contra a issue, na tela quando há tela) e o CI verde.

**Como o agente abre e fecha o PR.** O `gh pr create --body-file <arquivo>` leva o `.github/PULL_REQUEST_TEMPLATE.md` preenchido, gravado fora do repositório. O `gh pr create` e o `gh pr merge` rodam cada um numa chamada própria, sozinhos na linha; o push e o corpo vão em chamadas antes. O hook recusa o que falta e diz o quê (`knowledge/travas.md`).

**A versão.** Quando as portas passam (o CI verde no `main`, a bateria do `pnpm test:e2e` e as notas conferidas), o agente cria a tag anotada `vX.Y.Z` no `main` e a envia. A regra de tag do GitHub impede movê-la ou apagá-la. O detalhe está em `knowledge/versao-e-dependencias.md`.

**A issue.** Antes de abrir, buscar a mesma ideia nas issues abertas e nas fechadas. Ela nasce pelo modelo de `.github/ISSUE_TEMPLATE/` (spec ou defeito), com `gh issue create --body-file`. A prioridade, a milestone, o "blocked by" e a busca "o que pegar agora" estão em `knowledge/metadados.md`.

**A revisão.** As correções de uma rodada de revisão entram num commit só, e não um por achado.
