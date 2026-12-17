# Architecture: Admin (apps/admin)

## Stack

| Tecnologia | Versão | Papel |
|---|---|---|
| React | 19.2.4 | UI |
| Vite | 8.0.1 | bundler + dev server (porta 5173) |
| TanStack Router | 1.168.10 | roteamento file-based |
| TanStack Query | 5.96.1 | cache e estado de servidor |
| Zustand | 5.0.12 | estado global (auth, UI prefs) |
| React Hook Form | 7.72.0 | formulários |
| Zod | 4.0.0 | validação de schemas |
| Axios | 1.14.0 | HTTP client com interceptors |
| shadcn/ui | CLI 4.1.2 | componentes UI (style: new-york, primitivo: **radix-ui**) |
| Tailwind CSS | 4.2.2 | utility-first CSS |
| Lucide React | 1.7.0 | ícones |

## Estrutura de pastas

```
apps/admin/src/
├── app/
│   ├── routes/             ← rotas file-based
│   ├── routeTree.gen.ts    ← NUNCA EDITAR — gerado pelo TanStack Router
│   ├── providers.tsx
│   └── router.ts
├── components/
│   └── ui/                 ← 19 componentes shadcn/ui; os alterados à mão estão em ALTERADOS.md (ADR 005)
├── features/               ← domínios (auth, dashboard, users)
│   └── {domínio}/
│       ├── api/            ← chamadas HTTP (React Query hooks)
│       ├── components/     ← componentes do domínio
│       ├── hooks/          ← hooks específicos
│       └── types.ts
└── lib/
    ├── api/
    │   └── client.ts       ← Axios instance + interceptors JWT
    ├── react-query/
    │   └── query-client.ts ← configuração do QueryClient
    ├── stores/
    │   └── ui-preferences-store.ts  ← Zustand persist
    └── utils.ts
```

## HTTP Client (src/lib/api/client.ts)

Axios com interceptors automáticos e `timeout` de 30 s (`REQUEST_TIMEOUT_MS`): todo pedido termina, e o que o servidor não responde vira falha (um diálogo com o pedido em curso não se fecha, issue 98):
- **Request:** injeta `Authorization: Bearer {token}` se autenticado
- **Response 401:** tenta refresh via `PATCH /auth/token/refresh` (máx 1 tentativa, flag `_retry`)
- Se refresh falhar: `clearSession()` + navega para `/login`

URLs que ignoram o interceptor de refresh (SKIP_REFRESH_URLS):
`/auth/me/password`, `/auth/token/refresh`, `/auth/admin/login`, `/auth/login`, `/auth/logout`

## Auth Store (src/features/auth/store/auth-store.ts)

Estado global de autenticação via Zustand:
- `user: AuthUser | null`
- `token: string | null`
- `isAuthenticated: boolean`
- Métodos: `setSession()`, `clearSession()`, `setToken()`, `updateName()`

## Roteamento

File-based routing gerado pelo plugin TanStack Router no Vite:
- Rotas em `src/app/routes/`
- `routeTree.gen.ts` **nunca editar** — gerado automaticamente
- `_layout.tsx` — wrapper para todas as rotas autenticadas
- `__root.tsx` — root layout com providers

Rotas existentes: login, forgot-password, reset-password, dashboard, users (list/$id, a ficha sobre a lista: `knowledge/patterns/routing-admin.md`), profile, 403, 404 ($).

## Regras críticas

**UI sempre pt-BR:** o painel admin é monolíngue — nunca adicionar i18n de interface.

**shadcn/ui:** a aparência segue três camadas (ADR 005): tokens e variáveis do tema; componentes do projeto fora de `apps/admin/src/components/ui/`; variante ou classe no próprio arquivo de `ui/`, só quando a aparência precisa existir no componente. O arquivo de `ui/` alterado entra em `apps/admin/src/components/ui/ALTERADOS.md` e no corpo do PR, e daí em diante se atualiza com `add <componente> --diff <arquivo>` e mescla à mão, nunca `--overwrite`. Nas telas, `className` é para layout: cor e letra de componente não se sobrescrevem por ele. O primitivo de base é `radix-ui` (pacote unificado `^1.4.3`); **nunca importar de `@base-ui/react`** neste app — esse é o primitivo do `apps/web`. Ver `knowledge/patterns/shadcn-components.md`.

**routeTree.gen.ts:** nunca editar — qualquer edição será sobrescrita na próxima compilação.

**`to` vs `href`:** usar `to` (tipado pelo router) para links internos, `href` apenas para links externos.

## Aparência: tokens, letra e moldura (redesenho do admin, parte 1)

Os tokens moram no CSS do admin, e não em `packages/ui` (que só tem um `README.md`):

| Arquivo | O que guarda |
|---|---|
| `apps/admin/src/styles/tokens.css` | os quinze tokens de cor (`--u-*`): catorze nos dois temas (claro em `:root`, escuro em `.dark`) e um só no escuro (`--u-sheet-edge`), mais a letra e as medidas (topo de 48 px, menu de 200 px, raios 10, 6 e 3). Cada valor de cor está escrito só aqui |
| `apps/admin/src/index.css` | as variáveis do tema (`--background`, `--primary`, `--border`…), cada uma apontando um token; a escala de letra (`text-sm` = 16/22, `text-xs` = 14/20); as classes novas do tema; o import da letra |
| `apps/admin/src/styles/base.css` | o que vale para todo elemento: algarismos, o anel de foco (2 px em `--u-open`, afastado 2 px) e o movimento reduzido |
| `apps/admin/src/styles/shell.css` | a moldura: menu (o nome no alto é `PRODUCT_NAME`, de `apps/admin/src/lib/product.ts`, o mesmo do cabeçalho da ficha de entrada; "Em breve" sempre na linha de baixo do item), topo, área de conteúdo, cabeçalho de página (o título recebe o foco por programa, sem anel), a espera da abertura da sessão |
| `apps/admin/src/styles/wait.css` | o bloco de espera que só aparece depois do atraso (`WaitBlock`), com o pulso, que sai no movimento reduzido; os tempos são de `apps/admin/src/lib/wait-timing.ts` |
| `apps/admin/src/features/users/users-stage.css` | só o que é da lista e da ficha do usuário (larguras das colunas, em `rem`; alvos de ícone, com a lixeira na cor do texto, em perigo só sob o ponteiro ou no foco do teclado, e o contorno de 1 px em `--u-muted` quando desabilitada; reagrupamento abaixo de 1024 px; a posição, a largura, a sombra e a espera da ficha, e a altura guardada dos cinco pares sob uma frase; o título da lista em apagado sob a ficha coberta); a pele da tabela e a linha aberta são de `ui/table.tsx`, e o tom das linhas e das mensagens sob a ficha coberta, do `DataTable` (`context`); lê os mesmos tokens |
| `apps/admin/src/components/shared/RegionNotice.tsx` | a frase de estado de uma região, dentro e fora de tabela (`knowledge/patterns/data-table-admin.md`) |
| `apps/admin/src/styles/sheet.css` | a superfície da ficha dentro da moldura (`.sheet-surface`, com as quatro bordas), o título de seção (`.section-title`), a nota em apagado ao lado ou abaixo dele (`.section-note`) e o fio entre dois blocos (`.sheet-rule`). Quem desenha a superfície é `apps/admin/src/components/layout/SheetSurface.tsx` |
| `apps/admin/src/features/dashboard/dashboard-stage.css` | só o que é do dashboard: o corte de 1280 px, a posição e a largura da ficha de resumo, a altura guardada dos quatro pares, as larguras das colunas dos usuários recentes e o reagrupamento deles abaixo de 1024 px |
| `apps/admin/src/styles/entry.css` | o palco e a ficha das telas de entrada: posição, pele (no escuro, a linha de 1 px em `--u-sheet-edge` por dentro da borda), a letra do cabeçalho, do título e da descrição, a cor do ícone de estado e o link de texto. Quem a desenha é `apps/admin/src/components/layout/EntrySheet.tsx` |
| `apps/admin/src/components/shared/SubmitError.tsx` | a frase de erro de envio de um formulário, uma só no painel (`knowledge/patterns/error-handling.md`) |

- **Três planos de tom:** gaveta (fundo da janela, menu e topo), lista (área de conteúdo) e ficha (ficha, diálogo, lista de seletor, dica, aviso). Escuro por padrão, claro opcional, guardado em `admin-theme`.
- **Letra:** Alegreya Sans (`@fontsource/alegreya-sans`, pesos 400, 500 e 700), com algarismos alinhados. Nenhum texto com menos de 14 px.
- **Regras de cor:** `--u-open` diz só "aberto ou em foco", nunca em botão nem em texto; nenhum estado só por cor; no botão, no campo, no gatilho e na opção do seletor e no rótulo o desabilitado usa `--u-muted`, sem opacidade; `--u-warning` (a classe `text-warning`) é do "Não" de validado; o fundo em `--u-danger` é só do botão que confirma uma exclusão ou um descarte. Pisos: 4,5 no texto, 3 no contorno e na marca. Desde a issue 98: o rótulo de um campo com erro fica na cor de sempre (só o contorno do campo e a mensagem embaixo vão a `--u-danger`); a lixeira da lista fica em `--u-text` e vai a `--u-danger` só sob o ponteiro ou no foco do teclado; o botão desabilitado guarda o contorno (os de contorno, o contorno de campo, 4,03 no claro e 3,27 no escuro contra a ficha; a lixeira da própria linha, 1 px em `--u-muted`); o véu do claro é 55% (o plano do diálogo, branco, mede 3,75 contra a ficha velada) e o fio de 1 px da borda do diálogo é `--dialog-edge` (variável do tema em `index.css`: no claro, `--u-text`, 4,38 contra a ficha velada; no escuro, o contorno de campo).
- **A página do design system:** `design/design-system/admin/index.html`, que se abre direto do arquivo. `apps/admin/src/styles/design-system.test.ts` falha quando o bloco de tokens dela e o `tokens.css` divergem, ou quando um valor de cor de token aparece em outro arquivo de `apps/admin/src/` (`.css`, `.ts` e `.tsx`, fora os arquivos que terminam em .test.ts); confere também que a página tem as seções da tabela, das palavras, do campo de 32 px, da paginação, dos estados de região, da ficha do usuário, da ficha de entrada, da ficha de resumo, do gráfico e do perfil, que as sete frases de estado de `lib/region-texts.ts` que ela mostra aparecem nela, que "Dados de exemplo" é a frase de `features/dashboard/texts.ts` e que a página carrega o `sheet.css` do app e nenhuma regra do `components.css` sobre essas classes traz pele (cor, letra, contorno, respiro, raio); da ficha de entrada, que a página carrega o `entry.css` do app e o `components.css` não o copia, que cada classe `entry-*` usada na página existe nele e que cada frase de erro de envio é a de `features/auth/submit-error-texts.ts` (o que o `<style>` da página muda no palco e na ficha, o teste não olha); e, da issue 98, que a página diz as cinco frases de erro de envio do painel, a linha da releitura que falha e os dois tempos da espera com os valores do app, e as regras que se medem pelos tokens: o bloco de espera do claro contra os três planos, o véu do claro e o fio da borda do diálogo, o contorno dos desligados, a linha da faixa do gráfico e a da ficha de entrada no escuro, todas 3 ou mais. Não compara as medidas dos componentes, fora a altura da célula da tabela. Os componentes ali são um retrato (`components.css`, ao lado): quem muda um componente em `ui/` muda o retrato.
- **A espera só aparece se a resposta demorar** (issue 98): nada se desenha nos primeiros 400 ms; passou disso, a espera aparece e fica no mínimo 500 ms (`apps/admin/src/lib/wait-timing.ts`: `WAIT_DELAY_MS`, `WAIT_MIN_MS` e `useHeldWait`). Vale para toda região com blocos de espera e para a abertura da sessão. O bloco vai em `--wait` (variável do tema em `index.css`: no claro, `--u-field`, que mede 3 ou mais contra os três planos, 3,09 no menor, e fica parado, sem pulso, para não cair abaixo disso; no escuro, `--u-rule`, com o pulso de `animate-pulse`). A medida é a do bloco inteiro, a toda hora: o e2e amostra a opacidade durante um pulso. Regra em `knowledge/patterns/data-table-admin.md`.
- **Abrindo a sessão:** as rotas `_layout` e `login` têm `pendingComponent` (`SessionOpening`), com `pendingMs: WAIT_DELAY_MS` e `pendingMinMs: WAIT_MIN_MS`: o roteador segura o atraso e o tempo mínimo, e o componente desenha o bloco assim que entra. O roteador mostra o componente de espera também durante o `beforeLoad`. No `/login` o bloco aparece no lugar que o título de página tem na moldura, e a ficha só entra depois de a renovação falhar (recusada, erro do servidor ou rede).
- **A ficha de entrada:** `/login`, `/forgot-password`, `/reset-password`, `/403` e o endereço que não existe (`$`) ficam fora da moldura e usam o `EntrySheet`, que é o `main` da página: uma ficha de 440 px (a janela menos 32 px quando não cabe) sobre o plano da gaveta, com raio de 10, 24 px de respiro, sem sombra; no escuro, a linha de 1 px da ficha do usuário (`--u-sheet-edge`, 4,94 contra a gaveta), e no claro, só o tom. De 1024 px para cima o centro dela fica a 61,8% da largura da janela; abaixo, centrada. O topo é o mesmo nas cinco telas e em todos os estados: o que centra a ficha do login em repouso, com mínimo de 24 px, e a ficha cresce para baixo; a posição e a largura saem da largura da janela (`--entry-window`, em `vw`), e não da página, para a ficha não andar de lado quando um estado faz a página rolar num navegador de barra de rolagem clássica. Esse topo sai de `--entry-rest-height` (481 px, a altura medida dessa ficha), em `entry.css`: muda junto quando o conteúdo do login em repouso mudar de altura, e `apps/admin/tests/e2e/entry-screens.spec.ts` acusa. O componente recebe o título (o `h1`), a descrição, `brand` (o cabeçalho "launchpad", "Painel de administração" e o fio; as cinco telas o usam, o 403 e o 404 desde a issue 98) e `state` (`confirmed` ou `invalid`: o ícone de 20 px à esquerda da descrição, que diz o estado em palavras). O controle que tinha o foco no começo do envio (em geral o botão, que o navegador desfoca ao ser desabilitado) o recebe de volta por `apps/admin/src/lib/submit-focus.ts`, só se o foco caiu na página e o controle ainda está na tela.
- **A ficha dentro da moldura (parte 4, issue 93):** a superfície é uma só, `SheetSurface`: plano da ficha, 24 px de respiro, sem sombra e sem contorno, sem posição nem largura próprias (essas são da tela, por `className`). As bordas têm nome: `block` (raio 10 nos quatro cantos), `right` (encostada à direita: raio só nos dois cantos esquerdos), `docked` (sem raio, linha de 1 px à esquerda) e `flush` (sem raio e sem linha: a ficha é a área de conteúdo inteira); `edgeFrom1024`, `edgeFrom1280` (o corte do dashboard) e `edgeFrom1920` trocam a borda nos cortes do painel. Usam-na o resumo do dashboard, o perfil e a ficha do usuário (que escolhe a borda pelo desenho: `flush`, `right`, `docked`). Os pares de rótulo e valor são o `Pairs` e o `Pair` (`apps/admin/src/components/shared/Pairs.tsx`): `dl` em duas colunas, a do rótulo com 200 px, um par a cada 28 px, e `stacked` para o rótulo acima do valor.
- **Dashboard:** uma árvore só em toda janela (o título, a região "Resumo", os usuários recentes). Abaixo de 1280 px os três empilham, nessa ordem (issue 98). De 1280 px para cima o resumo fica fixo à direita, abaixo do topo, com metade da área de conteúdo, 624 px de 1440 em diante e 720 px, ancorado, de 1920 em diante; a largura dele tem duas esperas, para a tabela nunca estreitar quando a janela cresce (ela fica em 568 px de 1432 a 1440 px e em 952 px de 1824 a 1920 px). Quando o resumo e os recentes falham pelo mesmo motivo, a tela diz uma frase só, com um "Tentar de novo" só, que repete as duas leituras; para o membro (sem permissão), o gráfico também sai. O resumo tem os quatro números em pares, um fio e o gráfico; os recentes ficam direto sobre o plano da lista. As duas regiões leem por conta própria e cada uma decide o seu estado com `apps/admin/src/lib/use-read-region.ts` (`knowledge/patterns/data-table-admin.md`). O gráfico não lê nada (os dados são de exemplo, e a tela diz "Dados de exemplo", frase de `features/dashboard/texts.ts`).
- **Perfil:** uma ficha em bloco, da largura do conteúdo até 1104 px, com "Informações pessoais" e "Alterar senha" em duas colunas de 1024 px para cima e empilhadas, com um fio, abaixo disso. Só "Informações pessoais" lê (`useReadRegion`), e só ela tem estados (issue 98): a espera (os rótulos como texto, um bloco de 40 px no lugar de cada campo, nenhum botão, `aria-busy` na primeira coluna); os campos com o dado, com a linha de aviso acima deles quando uma releitura falha; o erro de leitura (a frase com "Tentar de novo" no lugar dos campos). "Alterar senha" não lê nada e fica sempre usável. A falha de envio de cada coluna é uma frase junto do botão dela (`knowledge/patterns/error-handling.md`).
- **Foco de volta:** o `ConfirmDialog` (ao cancelar; depois de confirmar, quem decide o foco é a tela), o `CreateUserDialog` e o diálogo "Alterar Perfil" da ficha do usuário, abertos por estado, devolvem o foco com `apps/admin/src/lib/return-focus.ts`; a gaveta do menu abre com o foco no primeiro item e o devolve por um `ref` do botão. O foco depois das ações da ficha e da lista (editar, trocar de página, excluir) está em `knowledge/patterns/routing-admin.md`; o do botão de envio que falha, em `knowledge/patterns/error-handling.md`.

## DataTable, estados de região e rodapé

O `DataTable` (`apps/admin/src/components/shared/DataTable/DataTable.tsx`) é a tabela genérica do painel, sobre `@tanstack/react-table` v8, com paginação manual. A pele mora em `ui/table.tsx`; a região mostra uma coisa por vez (espera, mensagem, vazio, conteúdo), e quem decide o estado é a tela. As propriedades, a ordem dos estados, o rodapé, o reagrupamento abaixo de 1024 px e o campo de 32 px estão em `knowledge/patterns/data-table-admin.md`.

## Stack adicional

- **Sonner:** o aviso flutuante (substituiu react-hot-toast), só para o que deu certo; nenhum aviso de erro no painel (issue 98)
- **React MD Editor (`@uiw/react-md-editor`):** editor rich text para campos de descrição.
  Requer import de CSS: `import '@uiw/react-md-editor/markdown-editor.css'`
- **Recharts:** o gráfico do dashboard, só por `apps/admin/src/components/shared/OutlineBarChart.tsx`: barras em contorno de 1 px em `--bar-line` (no claro, `--u-text`; no escuro, `--u-muted`), a faixa sob o ponteiro em `--u-hover` com a linha `--bar-cursor-line` (só no escuro, `--u-field`), cantos retos, os dois eixos, sem grade, sem legenda e sem animação, com `crispEdges` nas barras e na faixa (a biblioteca as põe em coordenada fracionária; sem ele, as laterais da faixa se espalhavam por dois pixels e mediam de 1,75 a 2,68 contra a ficha no escuro; com ele, 3,27, como a linha de cima). A camada de acessibilidade da biblioteca fica desligada: o desenho sai do Tab e da árvore (`aria-hidden`), e os mesmos dados vão numa lista fora da vista, antes dele. Não há variável `--chart-*` no tema; as duas variáveis do gráfico apontam tokens
- **MSW 2:** mock de API em testes
- **Playwright:** E2E (baseURL: localhost:5173, global-setup em `apps/admin/tests/e2e/global-setup.ts`)
