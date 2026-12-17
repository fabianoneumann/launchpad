# Padrão: tabela, estados de região e rodapé (admin)

Vale para toda lista do painel que usa o `DataTable` (hoje: `/users` e a tabela de usuários recentes do dashboard). Entrou na parte 2 do redesenho do admin (issue 83).

## A tabela de base e onde mora a pele

- **`apps/admin/src/components/ui/table.tsx`** (alterado, ver `ALTERADOS.md`) guarda a pele: sem contorno, raio nem fundo próprio; cabeçalho e células de 32 px (`h-8`), com um fio de 1 px por linha; cabeçalho em texto apagado e peso 400; texto em 16/22 (`text-sm`).
- A linha (`TableRow`) tem duas variantes `cva`: `interactive` (o realce sob o ponteiro, sem transição) e `tone="muted"` (a linha inteira em texto apagado, nunca por opacidade).
- **Os papéis vão escritos nos elementos** (`role="table"`, `rowgroup`, `row`, `columnheader`, `cell`): assim valem quando uma tela troca o `display` das células.
- A tela não repete a pele. `apps/admin/src/features/users/users-stage.css` guarda só o que é da lista de usuários: as larguras das colunas, a linha aberta e o reagrupamento.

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
  rowClassName={...} columnAttrs={...} paginationAttrs={...}
/>
```

- Opções de itens por página: `[10, 20, 50, 100]`; padrão `20`. `page` começa em 1.
- O número de itens por página se guarda por entidade em `useUIPreferencesStore`.
- `columnAttrs` devolve `className`, `aria-hidden`, `inert` e `data-label` por coluna, aplicados ao cabeçalho e às células.
- As colunas passadas devem ser as mesmas de uma renderização para a outra (`useMemo`): a célula é desenhada pela função da coluna, e uma função nova remonta todas as células e tira o foco do controle que o tinha.

## Os estados de região

A região da tabela mostra **uma coisa**, nesta ordem, com o cabeçalho de pé em todas:

1. **Espera** (`isLoading`): `WaitRows`, uma linha por item da página pedida (`pagination.pageSize`; 5 sem paginação), com uma barra de 12 px a 60% em cada coluna que tem cabeçalho. As linhas levam `aria-hidden` e `inert`, e a tabela, `aria-busy`.
2. **Mensagem** (`message`): `RegionMessageRow`, uma linha de 48 px com a frase à esquerda, sem ícone, e a ação depois dela.
3. **Vazio** (`data` sem linhas): a mensagem de `emptyState`, ou "Nenhum resultado encontrado.".
4. **Conteúdo.**

Só a linha de dado (`data-kind="data"`) realça sob o ponteiro; as de espera e de mensagem não.

**Quem decide o estado é a tela,** e não o `DataTable`. Em `UsersList.tsx`:

| Estado | Quando | O que mostra |
|---|---|---|
| sem permissão | a leitura responde 403 | a frase, em texto comum, sem botão |
| erro de leitura | qualquer outra falha (500, rede) | a frase em perigo, com `role="alert"`, e "Tentar de novo" |
| fora do intervalo | a leitura traz zero linhas e `total` maior que zero | a frase, com o rodapé |
| vazio | zero linhas e `total` zero | duas frases na mesma linha, a segunda apagada |

- As frases moram em `apps/admin/src/lib/region-texts.ts`, e só lá.
- **"Tentar de novo"** repete a leitura (`refetch`) sem mudar o endereço. Durante a nova leitura a região mostra a espera, e o botão deixa de existir: se o foco estava nele, vai ao título da página; se a leitura falha de novo, volta ao botão.
- Sob a ficha coberta, a frase do erro vai em texto apagado e o botão sai da árvore (`aria-hidden` e `inert`), como o resto da lista.
- No diálogo de criar usuário, a falha de envio que não é de um campo (403, 500, rede) aparece como uma frase com `role="alert"` acima dos botões; some ao enviar de novo e ao fechar. O 409 segue sob o campo do e-mail.

## O rodapé

Aparece só com `pagination` e `rowCount` maior que zero. A lista de usuários passa o total só no conteúdo e no fora do intervalo: na espera, no erro, no sem permissão e no vazio não há rodapé.

A 16 px da tabela: o seletor de itens à esquerda; "página / total" entre duas setas de 32 px sem contorno, no meio; "N resultados" à direita, em texto apagado. Quando o rodapé tem menos de 448 px (consulta de contêiner `@md`), fica em duas linhas: seletor e contagem em cima, a paginação embaixo.

## O reagrupamento abaixo de 1024 px

O corte é o da moldura e da ficha: `@media (width < 1024px)`, em `users-stage.css`. A árvore não muda: a linha continua `tr` com suas `td`, dispostas em linhas (olho, nome e lixeira; e-mail; perfil, validado, status e data em pares de rótulo e valor). O rótulo de cada par é desenhado pelo CSS a partir do `data-label` da célula, com alternativa de texto vazia; o cabeçalho é recortado a 1 px, e não removido, e segue nomeando as células. A lixeira é a última célula da linha e é desenhada na primeira linha por `order`; o Tab segue a ordem da árvore. Nada rola de lado.

De 1024 px até 1151 px de janela a tabela (mínimo de 904 px) ainda rola de lado dentro do próprio contêiner; a página, nunca.

## O campo de 32 px e a busca

- `ui/input.tsx` (alterado) tem a variante `inputSize`: `default` (40 px) e `sm` (32 px, a altura da linha da tabela).
- `apps/admin/src/components/shared/SearchField.tsx` é o campo `sm` com a lupa dentro (decoração, `aria-hidden`). Na lista de usuários se chama "Busca", e os dois seletores, "Filtrar por perfil" e "Filtrar por status".

## Perfil, validado e status

Por palavra, sem selo: `RoleBadge` ("Admin" em peso 500, "User" em texto apagado), `ValidatedWord` ("Sim"; "Não" em `text-warning`, ou no tom da linha quando ela é apagada) e `StatusBadge` ("Ativo"; "Deletado" em perigo). `ui/badge.tsx` não tem mais uso no painel, como `shared/EmptyState.tsx` e `shared/LoadingSkeleton.tsx`; os três arquivos seguem no repositório.
