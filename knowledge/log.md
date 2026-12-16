# Log da base

Registro com a entrada nova no fim. As últimas: `grep "^## \[" knowledge/log.md | tail -5`.

Formato: `## [AAAA-MM-DD] <tipo> | <assunto>`, conferido pelo hook do commit e pelo CI. Os tipos: **`setup`** (a estrutura da base), **`decisao`** (um ADR novo ou revisto), **`nota`** (o que se aprendeu numa entrega), **`analise`** (uma investigação em `analysis/`) e **`versao`** (uma versão cortada). Tipo novo entra aqui na mesma operação em que é usado pela primeira vez.

## [2026-12-16] setup | a base ganha o processo: o CI, as travas, os modelos e o onboarding

O Launchpad já tinha o código (a `api`, o `admin`) e a base em `knowledge/` (a arquitetura, os padrões, quatro ADRs). Entram o processo (`processo.md`, `metadados.md`, `travas.md`, `versao-e-dependencias.md`, `plano.md`), os modelos de issue e de PR, o CI, o Dependabot de segurança, os hooks do git e o do agente, e o onboarding em `onboarding/`. Antes, os testes unitários, o lint, os tipos, o build e o formato passaram a rodar numa máquina limpa, sem `.env`.

## [2026-12-16] setup | as plantas nascem: blueprints/, com a do CRM em rascunho

A pasta `blueprints/` traz as soluções que se constroem em cima da base, sem o código: a arquitetura, as decisões que ficam com quem implementa e as specs em ordem. A primeira é a do CRM de atendimento, com a arquitetura, três decisões e a spec 001 detalhada.
