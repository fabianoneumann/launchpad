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
- **O foco** vai ao título da ficha ao abrir (`h1`, `tabindex="-1"`), sem anel: o título não é controle. Ao fechar, vai ao olho da linha da pessoa ou, sem ela na página, ao título "Usuários".
- **A letra e as cores** são as do painel: Alegreya Sans 16/22, com `lining-nums` e, nos números, `tabular-nums`; a linha da tabela tem 32 px.
- **A ficha coberta** se separa da lista pela sombra; no tema escuro, em que a sombra quase não aparece, leva também uma linha clara de 1 px na borda esquerda, com contraste de pelo menos 3 contra a lista. A ancorada tem borda esquerda de 1 px nos dois temas, sem sombra.
- **A tabela** tem largura fixa de colunas e mínimo de 904 px (abaixo disso rola de lado no contêiner); nome e e-mail longos quebram, o e-mail depois do `@` e dos pontos (`features/users/lib/breakable-email.tsx`).
