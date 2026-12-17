# Pattern: Routing (Admin)

## File-based routing com TanStack Router

Rotas ficam em `src/app/routes/`. O plugin Vite gera `routeTree.gen.ts` automaticamente.
**Nunca editar `routeTree.gen.ts`** — qualquer edição é sobrescrita na próxima compilação.

## Convenções de nomes de arquivo

| Arquivo | Resultado |
|---|---|
| `index.tsx` | rota `/` |
| `login.tsx` | rota `/login` |
| `_layout.tsx` | layout para rotas filhas (sem segmento de URL) |
| `__root.tsx` | root layout (sem segmento de URL) |
| `_layout/users/index.tsx` | rota `/users` dentro do layout autenticado |
| `_layout/users/$id.tsx` | rota `/users/:id` (parâmetro dinâmico) |
| `$.tsx` | rota 404 (catch-all) |

## Rotas existentes

```
/                   → index.tsx (redirect)
/login              → login.tsx
/forgot-password    → forgot-password.tsx
/reset-password     → reset-password.tsx
/403                → 403.tsx
/*                  → $.tsx (404)
/_layout            → _layout.tsx (wrapper autenticado)
  /dashboard        → _layout/dashboard/index.tsx
  /users            → _layout/users/index.tsx
  /users/:id        → _layout/users/$id.tsx
  /profile          → _layout/profile.tsx
```

**A rota `/reset-password` é destino de e-mail.** O e-mail de recuperação de senha e o de convite levam a ela, com `?token=`. A API escreve esse caminho num lugar só (`RESET_PASSWORD_PATH`, em `apps/api/src/lib/mail/reset-password-link.ts`): quem renomear a rota muda a constante na mesma entrega, senão o link do e-mail cai no 404.

## Auth guard com beforeLoad

```ts
// _layout.tsx
export const Route = createFileRoute('/_layout')({
  beforeLoad: ({ context }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: AuthenticatedLayout,
})
```

## Navegação interna

```tsx
import { Link, useNavigate } from '@tanstack/react-router'

// Link tipado — TypeScript valida se a rota existe
<Link to="/items/$id" params={{ id: item.id }}>Ver item</Link>

// Programático
const navigate = useNavigate()
navigate({ to: '/users', search: { page: 1 } })
```

**`to` vs `href`:**
- `to` — rotas internas, tipado pelo router, auto-complete
- `href` — apenas links externos (ex: `href="https://..."`)
Usar `href` para rotas internas causa erros silenciosos de tipagem.

## Parâmetros de rota e busca

```ts
// acessar parâmetro de URL (/users/:id)
const { id } = Route.useParams()

// acessar query params (/users?page=1)
const { page } = Route.useSearch()
```

## A ficha sobre a lista (`/users/$id`)

A rota do detalhe desenha a ficha da pessoa e, de 1024 px para cima, a lista por baixo (coberta) ou ao lado (ancorada, de 1920 px para cima); abaixo de 1024 px a ficha é a página. Quem junta as duas é `UserSheetPage`, o componente da rota; `UsersList` e `UserDetailPage` não se conhecem.

- **O desenho** vem de `window.innerWidth` (`features/users/lib/sheet-layout.ts`), e não de media query: a árvore de acessibilidade e o CSS seguem o mesmo valor. Redimensionar não remonta a ficha; trocar de pessoa remonta (`key={id}`).
- **Fora da árvore** é `aria-hidden` e `inert` juntos, por coluna (`OUT_OF_TREE`): o `inert` sozinho não tira o elemento das buscas por papel.
- **O estado da lista** mora no endereço só em `/users`. Sob a ficha ele vem da memória de execução (`features/users/lib/list-memory.ts`); a rota do detalhe não tem `validateSearch`, e `Route.useSearch()` da rota índice não se chama fora dela.
- **Aberta pelo endereço** (ou recarregada), a ficha vem com a lista por baixo, no estado sem origem: `{ page: 1, perPage: 10, status: 'active' }`. Mostrar esse estado não grava a memória.
- **"Voltar", Esc e a volta depois de excluir** levam a `/users` com o estado da memória; com ela vazia, com o estado sem origem. A trilha "Usuários" vai a `/users` sem parâmetros.
- **O Esc** fecha uma coisa por toque (dica ou seletor, diálogo, ficha). Não fecha a ficha com a edição aberta, nem com o cursor num campo de texto (a busca da lista viva incluída): ali a tecla é do campo.
- **Sair com a edição mudada** pergunta antes de descartar, pelo `ConfirmDialog` ("Descartar as alterações?"). Quem segura a saída é o roteador (`useBlocker`, em `UserDetailPage`), então vale para toda navegação: o olho de outra pessoa, "Voltar", a trilha, o menu, o botão de voltar do navegador. Sem mudança, sai direto. A navegação que não deve perguntar passa `ignoreBlocker: true` (hoje, a volta depois de excluir pela lixeira a pessoa aberta). Fechar a aba ou recarregar não pergunta.
- **O foco** vai ao título da ficha ao abrir (`h1`, `tabindex="-1"`), sem anel: o título não é controle. O `h1` é o mesmo elemento em todos os estados da ficha, então o foco fica nele quando o dado chega. Ao fechar, vai ao olho da linha da pessoa ou, sem ela na página, ao título "Usuários".
- **A letra e as cores** são as do painel: Alegreya Sans 16/22, com `lining-nums` e, nos números, `tabular-nums`; a linha da tabela tem 32 px.
- **A ficha coberta** se separa da lista pela sombra; no tema escuro, em que a sombra quase não aparece, leva também uma linha clara de 1 px na borda esquerda, com contraste de pelo menos 3 contra a lista. A ancorada tem borda esquerda de 1 px nos dois temas, sem sombra.
- **A tabela** tem largura fixa de colunas e mínimo de 904 px (abaixo disso rola de lado no contêiner); nome e e-mail longos quebram, o e-mail depois do `@` e dos pontos (`features/users/lib/breakable-email.tsx`).

### Os estados da ficha

A região da ficha mostra **uma coisa por vez**, decidida numa função só (`sheetStateOf`, em `UserDetailPage.tsx`), nesta ordem de precedência:

| Nº | Quando | O que mostra |
|---|---|---|
| 1 | há registro na tela | a ficha com os dados, mesmo que uma releitura falhe (404 ou 500) |
| 2 | sem registro e sem resposta (`isPending`, que cobre a leitura parada sem rede), ou a leitura que "Tentar de novo" pediu | a espera: `aria-busy` na região, os rótulos de pé, uma barra no lugar de cada valor, do nome na trilha e do título |
| 3 | a leitura responde 403 | "Você não tem permissão para acessar esta página", sem botão |
| 4 | a leitura responde 404, ou 400 (o ID que não é um UUID) | "Este usuário não está disponível.", sem botão |
| 5 | qualquer outra falha (500, rede) | "Não foi possível carregar os dados." em perigo, com `role="alert"`, e "Tentar de novo" |

- **O caso 1 é a regra do painel** (issue 98): o registro na tela fica quando uma releitura falha, e a linha "Não foi possível atualizar os dados." entra acima dele, com "Tentar de novo" (`RefreshNotice`); na lista, o mesmo. Com a ficha aberta, só a ficha fala: a lista por baixo, se falha ou é negada, fica em branco.
- **Sem registro** (2 a 5) não há nenhum "—" nem os botões "Editar", "Alterar Perfil" e "Excluir"; o título e a trilha dizem "Usuário" (na espera, uma barra, e o `h1` leva `aria-label="Usuário"`). Nos estados 3 e 4 a ficha tem só a trilha, o título, "Voltar" e a frase; no 5, "Informações" e "Datas" ficam de pé, com a frase no lugar dos pares.
- **A leitura que falha com 400, 403 ou 404 não é tentada de novo em seguida** (`retry`, em `features/users/hooks/useUser.ts`); a releitura de fundo (a janela de volta ao foco, uma invalidação) continua valendo. Nas outras falhas, segue a repetição do cliente de consulta, lida dele e não escrita de novo no hook.
- **Uma releitura de fundo** com uma frase na tela não volta à espera: a ficha guarda a última falha até uma resposta chegar.
- **"Tentar de novo"** repete só a leitura da ficha, sem mudar o endereço e sem reler a lista. O foco segue a regra da lista: se estava no botão, vai ao título durante a espera; se falha de novo, volta ao botão, desde que não tenha ido a outro lugar; se dá certo, fica no título.
- A frase é o `RegionNotice` (`knowledge/patterns/data-table-admin.md`); as frases moram em `apps/admin/src/lib/region-texts.ts`.
- **O foco nas ações da ficha** (issue 98): "Editar" leva o foco ao primeiro campo (Nome); "Cancelar" e o salvar que dá certo o devolvem a "Editar"; fechar "Alterar Perfil" (confirmar, cancelar ou Esc) o devolve a "Alterar Perfil" (`apps/admin/src/lib/return-focus.ts`); o salvar que falha devolve o foco a "Salvar". Na lista, trocar de página deixa o foco no controle usado (o rodapé fica na tela com o último total dos mesmos filtros enquanto a página lê; se a seta usada fica desabilitada, a outra o recebe), e excluir pela lixeira leva o foco ao olho da linha que tomou o lugar (a última, quando era a última), ou ao título da lista, quando ela fica vazia.
