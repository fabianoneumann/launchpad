# Padrão: tabela, estados de região e rodapé (admin)

Vale para toda lista do painel que usa o `DataTable` (hoje: `/users` e a tabela de usuários recentes do dashboard). Entrou na parte 2 do redesenho do admin (issue 83); a parte 4 (issue 93) tirou o `Card` do dashboard e deu à tabela de lá os mesmos estados de leitura (espera, sem permissão, erro de leitura, com "Tentar de novo").

## A tabela de base e onde mora a pele

- **`apps/admin/src/components/ui/table.tsx`** (alterado, ver `ALTERADOS.md`) guarda a pele da tabela, da linha, do cabeçalho e da célula (`TableFooter` e `TableCaption`, sem uso, não foram tocados): sem contorno, raio nem fundo próprio; cabeçalho e células de 32 px (`h-8`), com um fio de 1 px por linha; cabeçalho em texto apagado e peso 400; texto em 16/22 (`text-sm`).
- A linha (`TableRow`) tem três variantes `cva`: `interactive` (o realce sob o ponteiro, sem transição), `tone="muted"` (a linha inteira em texto apagado, nunca por opacidade) e `open` (a linha do registro aberto: fundo `bg-row-open`, texto comum e uma barra de 4 px na primeira célula; vence o tom apagado e o realce). A célula (`TableCell`) tem `strong` (peso 500).
- **Os papéis vão escritos nos elementos** (`role="table"`, `rowgroup`, `row`, `columnheader`, `cell`): assim valem quando uma tela troca o `display` das células.
- A tela não repete a cor, a letra nem o fio. `apps/admin/src/features/users/users-stage.css` guarda o que é da lista e da ficha do usuário: as larguras das colunas, o respiro das duas colunas que quebram linha, os alvos de ícone e o reagrupamento (que refaz, em bloco, a altura da linha de mensagem). A linha aberta e o tom das linhas e das mensagens sob a ficha coberta saíram dali na parte 3 (issue 91): a primeira é a variante `open` de `ui/table.tsx`, o segundo é a propriedade `context` do `DataTable`. Ali ficou só o título da lista em apagado sob a ficha coberta.

## DataTable (`apps/admin/src/components/shared/DataTable/DataTable.tsx`)

Genérico sobre `@tanstack/react-table` v8, com paginação manual:

```tsx
<DataTable
  columns={columns}            // ColumnDef<T>[]
  data={data}
  isLoading={waiting}          // a espera
  rowCount={total}             // total de registros; sem ele (ou com 0) não há rodapé
  pagination={{ page, pageSize, onPageChange, onPageSizeChange }}
  message={message}            // RegionMessage: o que a região mostra no lugar das linhas
  emptyState={{ text, secondary }}  // RegionMessage, ou um nó de quem chama
  isRowMuted={(row) => !!row.deleted_at}
  isRowOpen={(row) => row.id === openId}  // a linha aberta
  rowTitleColumn="name"       // a coluna que vai em peso 500 na linha aberta
  context={covered}            // a tabela como contexto: linhas e mensagens apagadas, menos a linha aberta; sem realce
  rowClassName={...} columnAttrs={...} paginationAttrs={...}
/>
```

- Opções de itens por página: `[10, 20, 50, 100]`; padrão `20`. `page` começa em 1.
- Quem guarda o número de itens por página é a tela: hoje só a lista de usuários, em `usersPerPage` de `useUIPreferencesStore`.
- `columnAttrs` devolve `className`, `aria-hidden`, `inert` e `data-label` por coluna, aplicados ao cabeçalho e às células.
- As colunas passadas devem ser as mesmas de uma renderização para a outra (`useMemo`): a célula é desenhada pela função da coluna, e uma função nova remonta todas as células e tira o foco do controle que o tinha.

## Os estados de região

A região da tabela mostra **uma coisa**, nesta ordem, com o cabeçalho de pé em todas:

1. **Espera** (`isLoading`): `WaitRows`, uma linha por item da página pedida (`pagination.pageSize`; 5 sem paginação), com uma barra de 12 px a 60% em cada coluna cujo cabeçalho não é a cadeia vazia. As linhas levam `aria-hidden` e `inert`, e a tabela, `aria-busy`.
2. **Mensagem** (`message`): `RegionMessageRow`, uma linha de 48 px no mínimo, com a frase à esquerda, sem ícone, e a ação depois dela. Por dentro, a frase é o `RegionNotice` (`apps/admin/src/components/shared/RegionNotice.tsx`), que também serve fora de tabela (a ficha do usuário, o resumo do dashboard e o perfil): 16/22, tom de texto, de perigo ou apagado, `role="alert"` no perigo e `role="status"` nos outros (quem usa pode dizer outro; a linha de mensagem da tabela passa `status` em qualquer tom, e o `alert` do erro de leitura vem de quem usa a tabela, `UsersList` e `DashboardPage`), a ação 12 px depois da frase ou 8 px abaixo quando não cabe. A cor e a letra são dele; o respiro em volta é de quem o usa.
3. **Vazio** (`data` sem linhas): a mensagem de `emptyState`, ou "Nenhum resultado encontrado.".
4. **Conteúdo.**

Só a linha de dado (`data-kind="data"`) realça sob o ponteiro; as de espera e de mensagem não.

**Quem decide o estado é a tela,** e não o `DataTable`. No dashboard e no perfil, por `apps/admin/src/lib/use-read-region.ts` (abaixo). Em `UsersList.tsx`:

| Estado | Quando | O que mostra |
|---|---|---|
| sem permissão | a leitura responde 403 | a frase, em texto comum, sem botão |
| erro de leitura | qualquer outra falha (500, rede) | a frase em perigo, com `role="alert"`, e "Tentar de novo" |
| fora do intervalo | a leitura traz zero linhas e `total` maior que zero | a frase, com o rodapé |
| vazio | zero linhas e `total` zero | duas frases na mesma linha, a segunda apagada |

- As frases moram em `apps/admin/src/lib/region-texts.ts`, e só lá.
- **"Tentar de novo"** repete a leitura (`refetch`) sem mudar o endereço. Durante a nova leitura a região mostra a espera, e o botão deixa de existir: se o foco estava nele, vai ao título da página; se a leitura falha de novo, volta ao botão, desde que o foco ainda esteja no título.
- **`useReadRegion(query, titleRef, { dataFirst })`** é essa regra escrita uma vez, para as regiões que só leem: devolve o estado (`waiting`, `forbidden`, `readError` ou `data`) e as propriedades do botão (`RegionRetry`, o "Tentar de novo" `outline` e `sm`), com o mesmo foco. Sem `dataFirst` a ordem é a da lista (espera; 403; erro de leitura, mesmo com um dado antigo guardado; dado), e é a das duas regiões do dashboard: o resumo (a frase fica no lugar dos quatro pares, com a altura deles, e o "—" é só o número que não veio numa leitura que respondeu) e os usuários recentes (a frase na linha de mensagem). Com `dataFirst` o dado na tela vem primeiro (dado; espera; erro de leitura): é o perfil, que passa também `noForbidden` (a leitura dele pede só uma sessão, e um 403 ali é erro de leitura, com o botão). O erro que uma releitura feita pelo próprio cliente apaga fica guardado até ela responder, para a frase não piscar; a pedida por "Tentar de novo" mostra a espera. A `UsersList` ainda tem a regra escrita nela.
- Sob a ficha coberta (`context`), as linhas vão em texto apagado, menos a linha aberta, e nenhuma realça; a frase do erro vai em texto apagado e o botão sai da árvore (`aria-hidden` e `inert`), como o resto da lista.
- No diálogo de criar usuário, a falha de envio que não é de um campo (403, 500, rede) aparece como uma frase com `role="alert"` acima dos botões; some ao enviar de novo e ao fechar. O 409 segue sob o campo do e-mail.

## O rodapé

Aparece só com `pagination` e `rowCount` maior que zero. A lista de usuários não passa o total na espera nem no erro (o sem permissão é um erro); no vazio o total é zero. Assim o rodapé aparece só no conteúdo e no fora do intervalo.

A 16 px da tabela: o seletor de itens à esquerda; "página / total" entre duas setas de 32 px sem contorno, no meio; "N resultados" à direita, em texto apagado. Quando o rodapé tem menos de 448 px (consulta de contêiner `@md`), fica em duas linhas: seletor e contagem em cima, a paginação embaixo.

## O reagrupamento abaixo de 1024 px

O corte é o da moldura e da ficha: `@media (width < 1024px)`. Há dois blocos, um por tabela, cada um no CSS da sua tela: `users-stage.css` e `apps/admin/src/features/dashboard/dashboard-stage.css` (nome; e-mail; perfil e data em pares), que escolhe as células pela classe da coluna e as linhas por `data-kind`. Se o reagrupamento vira variante da tabela é o ponto 3 da issue 88, ainda aberto. O que segue descreve o da lista. A árvore não muda: a linha continua `tr` com suas `td`, dispostas em linhas (olho, nome e lixeira; e-mail; perfil, validado, status e data em pares de rótulo e valor). O rótulo de cada par é desenhado pelo CSS a partir do `data-label` da célula, com alternativa de texto vazia; o cabeçalho é recortado a 1 px, e não removido, e segue nomeando as células. A lixeira é a última célula da linha e é desenhada na primeira linha por `order`; o Tab segue a ordem da árvore. Nada rola de lado.

Em `/users`, sem ficha aberta, de 1024 px até 1151 px de janela (medido sem barra de rolagem vertical na página) a tabela (mínimo de 904 px) ainda rola de lado dentro do próprio contêiner; sob a ficha coberta o contêiner corta o que passa, sem rolar. A página, nunca.

## O campo de 32 px e a busca

- `ui/input.tsx` (alterado) tem a variante `inputSize`: `default` (40 px) e `sm` (32 px, a altura da linha da tabela).
- `apps/admin/src/components/shared/SearchField.tsx` é o campo `sm` com a lupa dentro (decoração, `aria-hidden`). Na lista de usuários se chama "Busca", e os dois seletores, "Filtrar por perfil" e "Filtrar por status".

## Perfil, validado e status

Por palavra, sem selo: `RoleBadge` ("Admin" em peso 500, "Member" em peso 400, "User" em texto apagado), `ValidatedWord` ("Sim"; "Não" em `text-warning`, ou no tom da linha quando ela é apagada) e `StatusBadge` ("Ativo"; "Deletado" em perigo). `ui/badge.tsx` não tem mais uso no painel, como `shared/EmptyState.tsx` e `shared/LoadingSkeleton.tsx`; os três arquivos seguem no repositório.
