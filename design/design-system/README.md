# Design System - Documentacao

Esta pasta organiza os documentos de referencia para o design system web, com, entre outras coisas, efeitos visuais, anomações, transições, backgrounds, componentes, padrões de pagina, etc.

## Arquivos

- `template.md`: modelo completo do design system para preencher e adaptar.
- `web-v1.md`: instancia da versao web v1 (ainda em branco).
- `admin/index.html`: o design system do painel (admin), que se abre direto do arquivo: os tokens, cada componente de base em cada estado e as decisoes. `admin/components.css` e o retrato dos componentes para essa pagina. O teste `apps/admin/src/styles/design-system.test.ts` falha quando o bloco de tokens da pagina e o CSS do app divergem.

## Fluxo recomendado

1. Use `template.md` como base estrutural.
2. Preencha e evolua no `web-v1.md`.
3. Mantenha o `template.md` como padrao reutilizavel para futuras versoes.