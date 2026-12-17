import { describe, it, expect, vi, beforeEach } from 'vitest'
import { configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/', () => ({
  Route: { useSearch: vi.fn() },
}))

import { Route } from '@/app/routes/_layout/users/'
import { listMemory, setReturnFocus, takeReturnFocus } from '../lib/list-memory'
const { UsersPage } = await import('./UsersPage')

const API_BASE = 'http://localhost:3333'

// The first render of a file pays for the lazy imports: give the async queries room.
configure({ asyncUtilTimeout: 5000 })

const alice = {
  id: 'user-1',
  name: 'Alice Silva',
  email: 'alice@test.com',
  role: 'MEMBER' as const,
  locale: 'pt-BR',
  validated_at: null,
  deleted_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}
const bob = { ...alice, id: 'user-2', name: 'Bob Souza', email: 'bob@test.com' }

function renderPage() {
  const usersRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users',
    component: UsersPage,
  })
  const userDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users/$id',
    component: () => null,
  })
  return renderWithRouter({ initialPath: '/users', routes: [usersRoute, userDetailRoute] })
}

beforeEach(() => {
  listMemory.clear()
  takeReturnFocus()
  vi.mocked(Route.useSearch).mockReturnValue({
    page: 2,
    perPage: 20,
    role: 'MEMBER',
    search: 'ali',
    status: 'all',
  })
  server.use(
    http.get(`${API_BASE}/users`, () => HttpResponse.json({ users: [alice, bob], total: 2 })),
  )
})

describe('UsersPage — a memória da lista', () => {
  it('grava o estado da lista a cada vez que /users é mostrada', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))
    expect(listMemory.get()).toEqual({
      page: 2,
      perPage: 20,
      role: 'MEMBER',
      search: 'ali',
      status: 'all',
    })
  })
})

describe('UsersPage — a tabela', () => {
  it('o olho é a primeira coluna, com o nome "Ver detalhes", e a lixeira a última', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    const row = screen.getByText('Alice Silva').closest('tr')!
    const cells = within(row).getAllByRole('cell')
    expect(within(cells[0]).getByRole('link', { name: 'Ver detalhes' })).toHaveAttribute(
      'href',
      '/users/user-1',
    )
    expect(within(cells.at(-1)!).getByRole('button', { name: 'Excluir' })).toBeInTheDocument()
  })

  it('em /users, "Usuários" é o h1 e nada sai da árvore', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    expect(screen.getByRole('heading', { level: 1, name: 'Usuários' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /novo usuário/i })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader')).toHaveLength(8)
    expect(document.querySelector('[inert]')).toBeNull()
  })
})

describe('UsersPage — os nomes acessíveis e as palavras', () => {
  it('a busca responde por "Busca" e os dois seletores pelo nome de cada um', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    expect(screen.getByRole('textbox', { name: 'Busca' })).toHaveAttribute(
      'placeholder',
      'Buscar por nome ou email...',
    )
    // the visible value stays inside the trigger: the screen tests find it by its text
    expect(screen.getByRole('combobox', { name: 'Filtrar por perfil' })).toHaveTextContent('Member')
    expect(screen.getByRole('combobox', { name: 'Filtrar por status' })).toHaveTextContent('Todos')
  })

  it('"Validado" lê "Sim" ou "Não" como texto, sem ícone', async () => {
    server.use(
      http.get(`${API_BASE}/users`, () =>
        HttpResponse.json({
          users: [alice, { ...bob, validated_at: '2024-01-02T00:00:00Z' }],
          total: 2,
        }),
      ),
    )
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    const cellOf = (name: string) =>
      within(screen.getByText(name).closest('tr')!).getAllByRole('cell')[4]
    expect(cellOf('Alice Silva')).toHaveTextContent(/^Não$/)
    expect(cellOf('Bob Souza')).toHaveTextContent(/^Sim$/)
    expect(cellOf('Alice Silva').querySelector('svg')).toBeNull()
    expect(cellOf('Bob Souza').querySelector('svg')).toBeNull()
  })

  it('o perfil e o status são uma palavra num elemento, sem selo', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    const cells = within(screen.getByText('Alice Silva').closest('tr')!).getAllByRole('cell')
    expect(cells[3].firstElementChild).toHaveTextContent('Member')
    expect(cells[5]).toHaveTextContent('Ativo')
    expect(document.querySelector('[data-slot="badge"]')).toBeNull()
  })
})

describe('UsersPage — a linha do excluído', () => {
  it('fica em texto apagado pelo tom da linha, nunca por opacidade, e sem lixeira', async () => {
    server.use(
      http.get(`${API_BASE}/users`, () =>
        HttpResponse.json({
          users: [alice, { ...bob, deleted_at: '2024-02-01T00:00:00Z' }],
          total: 2,
        }),
      ),
    )
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    const row = screen.getByText('Bob Souza').closest('tr')!
    expect(row).not.toHaveClass('opacity-50')
    expect(row).toHaveClass('text-muted-foreground')
    expect(within(row).getByText('Deletado')).toHaveClass('text-destructive')
    expect(within(row).getByText('Não')).not.toHaveClass('text-warning')
    expect(within(row).queryByRole('button')).toBeNull()
    expect(within(row).getByRole('link', { name: 'Ver detalhes' })).toBeInTheDocument()
    expect(screen.getByText('Alice Silva').closest('tr')).not.toHaveClass('text-muted-foreground')
  })
})

describe('UsersPage — os ícones', () => {
  it('"Novo Usuário" não tem ícone, a lupa é decoração e nenhum cabeçalho de coluna tem ícone', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Alice Silva'))

    expect(screen.getByRole('button', { name: 'Novo Usuário' }).querySelector('svg')).toBeNull()
    const magnifier = screen
      .getByRole('textbox', { name: 'Busca' })
      .parentElement!.querySelector('svg')
    expect(magnifier).toHaveAttribute('aria-hidden', 'true')
    expect(document.querySelector('thead svg')).toBeNull()
    // per row: the eye and the trash can, and nothing else
    const row = screen.getByText('Alice Silva').closest('tr')!
    expect(row.querySelectorAll('svg')).toHaveLength(2)
  })
})

describe('UsersPage — a confirmação de exclusão', () => {
  it('diz o nome da pessoa daquela linha', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    const row = screen.getByText('Bob Souza').closest('tr')!
    await userEvent.click(within(row).getByRole('button', { name: 'Excluir' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Tem certeza que deseja excluir Bob Souza?',
    )
  })
})

describe('UsersPage — o foco depois de cancelar a exclusão', () => {
  it('cancelar devolve o foco à lixeira da linha, que segue sendo o mesmo elemento', async () => {
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    const trash = () =>
      within(screen.getByText('Bob Souza').closest('tr')!).getByRole('button', { name: 'Excluir' })
    const opener = trash()
    await userEvent.click(opener)
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }),
    )

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    // the cells are not mounted again when the list renders: the opener is still on the page
    expect(trash()).toBe(opener)
    await waitFor(() => expect(trash()).toHaveFocus())
  })
})

describe('UsersPage — o foco na volta da ficha', () => {
  it('vai ao olho da linha da pessoa que estava aberta', async () => {
    setReturnFocus({ kind: 'row', userId: 'user-2' })
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    const row = screen.getByText('Bob Souza').closest('tr')!
    await waitFor(() =>
      expect(within(row).getByRole('link', { name: 'Ver detalhes' })).toHaveFocus(),
    )
  })

  it('vai ao título "Usuários" quando a pessoa não está na página mostrada', async () => {
    setReturnFocus({ kind: 'row', userId: 'user-99' })
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    const title = screen.getByRole('heading', { level: 1, name: 'Usuários' })
    await waitFor(() => expect(title).toHaveFocus())
    expect(title).toHaveAttribute('tabindex', '-1')
  })

  it('vai ao título quando a leitura da lista falha', async () => {
    server.use(http.get(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 500 })))
    setReturnFocus({ kind: 'row', userId: 'user-2' })
    renderPage()

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Usuários' })).toHaveFocus(),
    )
  })

  it('depois de excluir, vai sempre ao título', async () => {
    setReturnFocus({ kind: 'title' })
    renderPage()
    await waitFor(() => screen.getByText('Bob Souza'))

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Usuários' })).toHaveFocus(),
    )
  })
})
