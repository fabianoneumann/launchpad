# Knowledge Base — Índice

Base de conhecimento do projeto launchpad. Mantida pelo agente, com o texto validado pela pessoa.
Antes de implementar qualquer feature, leia os arquivos relevantes para a tarefa.

## Processo

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [README.md](README.md) | As regras de operação da base | Antes de escrever na base |
| [processo.md](processo.md) | O fluxo por issue, do plano ao merge, com o porquê | Ao escrever ou trabalhar uma issue, abrir um PR ou mudar o fluxo |
| [plano.md](plano.md) | Os arcos da base e a ordem sugerida | Ao abrir uma milestone ou decidir o que vem depois |
| [metadados.md](metadados.md) | Prioridade, milestone, "blocked by" e a busca do que pegar agora | Ao abrir uma issue |
| [travas.md](travas.md) | O que cada trava recusa e por quê | Quando uma trava recusar um comando, ou ao mudar o CI ou um hook |
| [migracoes.md](migracoes.md) | O caminho de toda mudança de schema, o que perguntar ao SQL, a declaração da migração que remove dado, o que o CI cobra e quando o agente zera o banco sem pedir | Ao mudar o `schema.prisma`, criar ou revisar uma migração, instalar uma versão que traz migração, ou zerar um banco |
| [versao-e-dependencias.md](versao-e-dependencias.md) | A tag, as portas da versão e o Dependabot | Ao cortar uma versão ou receber um PR do Dependabot |
| [log.md](log.md) | O que aconteceu e quando | Para saber o histórico recente |
| [decisions/000-modelo.md](decisions/000-modelo.md) | O modelo de ADR | Ao registrar uma decisão |

## Arquitetura

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [architecture/monorepo.md](architecture/monorepo.md) | Turborepo, pnpm workspaces, apps, packages, comandos | Qualquer tarefa no projeto |
| [architecture/api.md](architecture/api.md) | Stack, estrutura de pastas, 3 camadas, RBAC, Fastify config | Trabalhar em apps/api |
| [architecture/admin.md](architecture/admin.md) | Stack, shadcn/ui (três camadas), tokens, letra e moldura, a ficha das telas de entrada, a ficha dentro da moldura (`SheetSurface`, `Pairs`), o dashboard, o perfil e o gráfico, Axios client, auth store, feature folders | Trabalhar em apps/admin ou mexer na aparência do painel |

## Patterns — API e Admin

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [patterns/backend-module.md](patterns/backend-module.md) | Factory, repository, service, controller, rotas, testes | Criar módulo ou service no backend |
| [patterns/backend-controllers.md](patterns/backend-controllers.md) | Fire-and-forget, rate limiting por rota | Implementar operação secundária não-bloqueante ou configurar rate limit |
| [patterns/forms.md](patterns/forms.md) | Tabela de decisão web vs admin; padrão admin simples (shadcn form.tsx) e dinâmico (useFieldArray) | Criar formulário no admin ou decidir qual padrão usar |
| [patterns/routing-admin.md](patterns/routing-admin.md) | TanStack Router file-based, auth guard, `to` vs `href`; a ficha sobre a lista e os estados da ficha do usuário (registro, espera, 403, não disponível, erro de leitura) | Criar ou modificar rotas no admin, ou mexer na ficha do usuário |
| [patterns/data-table-admin.md](patterns/data-table-admin.md) | DataTable, a pele da tabela, a linha aberta e o tom de contexto, os estados de região (espera, mensagem, vazio, conteúdo), a espera com atraso, a releitura que falha sem apagar o dado, e quem os decide (`useReadRegion` no dashboard e no perfil), a frase de região (`RegionNotice`), o rodapé, o reagrupamento abaixo de 1024 px, o campo de 32 px e a busca | Criar ou mudar uma lista do admin, ou um estado de espera, erro ou vazio |
| [patterns/shadcn-components.md](patterns/shadcn-components.md) | Primitivos por app: admin=radix-ui, web=@base-ui/react; regra de isolamento cross-app | Adicionar componente ou importar primitivo shadcn/ui |
| [patterns/data-fetching.md](patterns/data-fetching.md) | Axios + interceptors, TanStack Query (admin SPA) | Implementar chamadas HTTP no admin |
| [patterns/testing.md](patterns/testing.md) | API: Vitest+InMemory+Supertest. Admin: Vitest+MSW+Playwright | Escrever ou corrigir testes na API ou no admin |
| [patterns/i18n.md](patterns/i18n.md) | i18n de conteúdo (API), UI pt-BR (admin), next-intl (web recomendado) | API: dados multilingual \| Web: interface ou locale switcher \| (Admin: UI é pt-BR fixo) |
| [patterns/error-handling.md](patterns/error-handling.md) | AppError, 3 padrões de e-mail por criticidade, logging; no admin, a frase de erro de envio de todo formulário (nenhum aviso flutuante de erro) e a tabela de respostas das telas de entrada, da ficha do usuário e do perfil | Adicionar tratamento de erros na API \| Escolher criticidade de envio de e-mail \| Dizer a falha de envio de um formulário do admin |
| [patterns/soft-delete.md](patterns/soft-delete.md) | deleted_at, flags showDeleted/onlyDeleted, critério de aplicação | Implementar deleção de entidade na API |
| [patterns/mail-provider.md](patterns/mail-provider.md) | Interface MailProvider, Resend/Fake, React Email render | Criar ou modificar qualquer envio de e-mail |
| [patterns/storage-provider.md](patterns/storage-provider.md) | Interface StorageProvider, R2, Fake, upload multipart, key convention | Criar ou modificar upload/deleção de arquivos |

## Patterns — Web (Next.js 16 + App Router)

> Patterns para quando apps/web for um site público com SEO, conteúdo multilingual e renderização híbrida (SSR/ISR + Client Components). Se o caso de uso for diferente — SPA interna, app mobile-first, dashboard — avalie outras stacks antes de seguir estes patterns.

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [patterns/forms-web.md](patterns/forms-web.md) | Field+Zod+useMutation, Field.Error com match, cross-field, input controlado async | Implementar formulários no web |
| [patterns/server-components.md](patterns/server-components.md) | Server vs Client Components, HydrationBoundary, cache tags | Implementar fetch ou rendering no web |
| [patterns/data-fetching-web.md](patterns/data-fetching-web.md) | serverFetch, Axios client, dual QueryClient singleton, HydrationBoundary, ISR vs force-dynamic | Implementar chamadas HTTP no web |
| [patterns/testing-web.md](patterns/testing-web.md) | Vitest, E2E mocked (page.route) vs servidor real, armadilha bundle JS | Escrever ou corrigir testes no web |
| [patterns/json-ld.md](patterns/json-ld.md) | JSON-LD em Server Components: técnica, ISR, sem fetch extra | Implementar structured data no web |

## Domain

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [domain/users.md](domain/users.md) | Modelo User, campo locale, token versioning | Qualquer feature relacionada a usuários ou locale preference |

## Skills

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [skills/when-to-use.md](skills/when-to-use.md) | Quando acionar cada skill disponível | Início de qualquer tarefa nova |

## Decisions (ADRs)

| Arquivo | Descrição |
|---|---|
| [decisions/001-soft-delete.md](decisions/001-soft-delete.md) | Por que usar soft delete em entidades com referências em histórico financeiro/operacional |
| [decisions/002-i18n-strategy.md](decisions/002-i18n-strategy.md) | i18n frouxa (locales parciais) vs estrita (todos obrigatórios) — critério de decisão |
| [decisions/003-form-pattern.md](decisions/003-form-pattern.md) | Web: Field+Zod+useMutation (sem RHF). Admin simples: shadcn form.tsx. Admin dinâmico: useFieldArray |
| [decisions/004-rendering-strategy.md](decisions/004-rendering-strategy.md) | Server Components (conteúdo público + ISR) vs Client Components (páginas do usuário) |
| [decisions/005-aparencia-em-tres-camadas.md](decisions/005-aparencia-em-tres-camadas.md) | Admin: tokens e tema; componentes do projeto; variante no arquivo de `ui/`, com `ALTERADOS.md` e `add --diff` |

## Analysis

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [analysis/nextjs-16-breaking-changes.md](analysis/nextjs-16-breaking-changes.md) | Breaking changes Next.js 16 vs 15: proxy.ts, noStore/cacheTag, params como Promise | Antes de scaffoldar ou implementar apps/web |

## Tooling

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [tooling/claude-code.md](tooling/claude-code.md) | Hooks, `$CLAUDE_PROJECT_DIR`, CWD, formato correto de scripts externos | Antes de modificar `.claude/settings.json` ou criar hooks |

## Commands

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [commands/known-issues.md](commands/known-issues.md) | Armadilhas e erros conhecidos em comandos e testes | Ao encontrar erro inesperado ou entrar em loop de erros ao executar comandos, hooks ou testes |
| [commands/reference.md](commands/reference.md) | Referência completa de comandos (watch, coverage, e2e:ui, studio) | Ao buscar flag ou variante não listada no CLAUDE.md, ou ao entrar em loop de erros ao executar comandos |

## Meta

| Arquivo | Descrição | Ler quando |
|---|---|---|
| [llm-wiki.md](llm-wiki.md) | Padrão arquitetural desta base de conhecimento: índice, schema, operações de ingestão e lint | Ao redesenhar, expandir ou reconfigurar a estrutura da base de conhecimento |
