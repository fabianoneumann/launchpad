# ADR 005: A aparência do admin em três camadas

> **Status:** aceita. **Data:** 2026-12-16. **Quem decidiu:** quem pediu a tela, na issue 79 (parte 1 do redesenho do admin), depois de ver o primeiro caminho construído.

## Decisão

A aparência do painel chega aos componentes por três camadas, nesta ordem de preferência: (1) tokens e variáveis do tema, para cor, letra, raio e anel de foco; (2) componentes do projeto, fora de `apps/admin/src/components/ui/`, que importam os do shadcn, quando o que muda é composição ou comportamento; (3) variante, tamanho ou classe no próprio arquivo de `apps/admin/src/components/ui/`, só quando a aparência precisa existir no componente. A regra antiga ("não editar `apps/admin/src/components/ui/`") cai: editar é permitido para a camada 3, com registro.

## Justificativa

As variáveis do tema alcançam cor, mas não altura, raio, sombra, opacidade do desabilitado, halo de foco nem animação de entrada, que as classes dos componentes fixam. O primeiro caminho desta parte deixava `ui/` intocado e punha a pele num CSS fora de camada, preso ao `data-slot` de cada componente: funcionou (657 leituras no navegador, nos dois temas, todas no valor pedido), mas uma regra fora de camada vence qualquer classe do Tailwind, também a que uma tela passa por `className`, sem aviso, e a aparência do botão ficava num arquivo longe do botão. A revisão achou um caso: o olho de "Mostrar senha" do login perdia a cor apagada que a tela pedia. Com as classes no próprio componente, o `className` da tela volta a valer (o `tailwind-merge` resolve o conflito; as classes novas do tema estão declaradas a ele em `apps/admin/src/lib/utils.ts`) e a aparência se lê onde o componente está. As mesmas 657 leituras passaram depois da troca.

O viés declarado: é o modo de uso que o shadcn propõe (o código do componente é do projeto). O custo assumido: atualizar um componente alterado deixa de ser um comando e passa a ser uma mescla à mão.

## Implementação

- **Camada 1:** `apps/admin/src/styles/tokens.css` (os tokens `--u-*`), `apps/admin/src/index.css` (as variáveis do tema apontando os tokens; no `@theme`, as classes que faltavam: `text-on-danger`, `bg-veil`, `rounded-surface`, `rounded-control`, `rounded-mark`, `text-section`, `text-warning`, `bg-row-open`, `animate-u-in` e `animate-u-out`) e `apps/admin/src/styles/base.css` (o que vale para todo elemento: os algarismos, o anel de foco e o movimento reduzido).
- **Camada 2:** `ConfirmDialog` (repassa a variante ao botão, a de perigo quando a tela pede `destructive`, e devolve o foco a quem abriu quando fecha sem confirmar), `PageLayout`, `Sidebar`, `TopBar`, `SessionOpening`, `EntrySheet` (a ficha das telas de entrada, com o CSS em `apps/admin/src/styles/entry.css`), `SheetSurface` (a ficha dentro da moldura, com o CSS em `apps/admin/src/styles/sheet.css`), `Pairs`, `RegionRetry`, `OutlineBarChart`, e os da lista e da ficha (`DataTable`, `RegionMessageRow`, `RegionNotice`, a frase de estado de uma região dentro e fora de tabela, `WaitRows`, `SearchField`, `SubmitError`, `RoleBadge`, `ValidatedWord`, `StatusBadge`); o aviso recebe as cores e a letra em `apps/admin/src/app/providers.tsx`.
- **Camada 3:** os arquivos listados em `apps/admin/src/components/ui/ALTERADOS.md` (arquivo, o que mudou, por quê). Cada arquivo alterado entra nessa lista e no corpo do PR. Daí em diante ele se atualiza com `pnpm dlx shadcn@latest add <componente> --diff <arquivo> --cwd apps/admin` e mescla à mão, nunca `--overwrite`.
- **Nas telas, `className` é para layout** (largura, posição, respiro). Cor e letra de componente não se sobrescrevem por `className`.
- **O anel de foco** tem uma regra geral, fora de camada (`base.css`), e o `users-stage.css` ainda o repete para quatro seletores da lista e da ficha; a superfície que recebe o foco só para prendê-lo (diálogo, gaveta, lista do seletor) diz `focus-visible:outline-none!`.
- **A página do design system** (`design/design-system/admin/index.html`) abre sem build e não lê as classes dos componentes: ela desenha os componentes com um retrato em `components.css`, ao lado, sobre os mesmos tokens.

O que a trava não pega: o arquivo de `ui/` alterado sem a linha em `ALTERADOS.md`; a cor passada por `className` numa tela; o retrato da página do design system que ficou para trás de um componente. Quem confere é a revisão do PR. O teste `apps/admin/src/styles/design-system.test.ts` pega os tokens, a presença das seções da página e as frases de estado de região; não compara medidas.

## Alternativas rejeitadas

- **CSS de fora preso ao `data-slot`** (o primeiro caminho): vence o `className` das telas sem aviso e separa a aparência do componente.
- **Só as variáveis do tema:** não alcançam altura, raio, sombra nem animação.
- **Embrulhar cada componente de `ui/` num componente do projeto:** dobra a superfície e não alcança os usos internos (o botão dentro do diálogo de confirmação).

## Exceções e notas

O rótulo de campo com erro ficava em perigo até a issue 98, quando quem pediu a tela decidiu que ele fica na cor de sempre: `form` entrou na lista de alterados. Dos nove arquivos de `ui/` que a parte 1 não tocou (avatar, badge, card, dropdown-menu, form, popover, separator, sidebar, table), a parte 2 alterou `table` e deixou `badge` sem uso (perfil, validado e status se dizem por palavra); a parte 4 tirou o cartão do dashboard e do perfil sem alterar nenhum arquivo de `ui/`: `card` ficou sem uso em tela, como `badge`, e segue no repositório. A issue 98 alterou ainda `button` (o desabilitado de contorno guarda o contorno de campo) e `skeleton` (o bloco de espera em `--wait`, que muda de cor com o tema).

**O que ficou sem prova:** a mescla de uma atualização real da CLI sobre um arquivo alterado (nenhuma foi feita ainda); mediria: a primeira atualização de um componente da lista.

**Revê se:** a mescla à mão passar a custar mais que a aparência no componente entrega, ou a lista de alterados cobrir quase todos os arquivos (aí os componentes de base passam a ser do projeto de vez, sem CLI).
