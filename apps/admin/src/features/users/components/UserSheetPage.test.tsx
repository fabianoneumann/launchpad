import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { configure, act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute, useParams } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'
import { useUIPreferencesStore } from '@/lib/stores/ui-preferences-store'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/$id', () => ({
  Route: { useParams: vi.fn() },
}))

import { router } from '@/app/router'
import { Route } from '@/app/routes/_layout/users/$id'
import { listMemory, takeReturnFocus } from '../lib/list-memory'
const { UserSheetPage } = await import('./UserSheetPage')

const API_BASE = 'http://localhost:3333'

// The first render of a file pays for the lazy imports: give the async queries room.
configure({ asyncUtilTimeout: 5000 })
const SHEET = 'Ficha do usuário'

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

const FROM_LIST = {
  page: 2,
  perPage: 20,
  role: 'MEMBER' as const,
  search: 'ali',
  status: 'all' as const,
}
const NO_ORIGIN = { page: 1, perPage: 10, status: 'active' }

let listRequests: URL[] = []
const originalWidth = window.innerWidth

function setWidth(width: number) {
  act(() => {
    window.innerWidth = width
    window.dispatchEvent(new Event('resize'))
  })
}

function renderSheet() {
  const sheetRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users/$id',
    component: UserSheetPage,
  })
  const usersRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users',
    component: () => null,
  })
  return renderWithRouter({ initialPath: '/users/user-1', routes: [sheetRoute, usersRoute] })
}

async function sheetReady() {
  const sheet = await screen.findByRole('region', { name: SHEET })
  await within(sheet).findByText('alice@test.com')
  return sheet
}

beforeEach(() => {
  listRequests = []
  listMemory.clear()
  takeReturnFocus()
  vi.mocked(Route.useParams).mockReturnValue({ id: 'user-1' })
  useUIPreferencesStore.setState({ usersPerPage: 20 })
  useAuthStore.setState({
    user: { id: 'admin-1', name: 'Admin', email: 'admin@test.com', role: 'ADMIN', locale: 'pt-BR' },
    token: 'token',
    isAuthenticated: true,
  })
  server.use(
    http.get(`${API_BASE}/users`, ({ request }) => {
      listRequests.push(new URL(request.url))
      return HttpResponse.json({ users: [alice, bob], total: 2 })
    }),
    http.get(`${API_BASE}/users/user-1`, () => HttpResponse.json({ user: alice })),
  )
})

afterEach(() => {
  window.innerWidth = originalWidth
})

describe('a regra dos três desenhos, nas larguras de borda', () => {
  it('1023 px, página inteira: só a ficha; a lista não se desenha nem entra na árvore', async () => {
    setWidth(1023)
    renderSheet()
    const sheet = await sheetReady()

    expect(sheet.closest('[data-layout]')).toHaveAttribute('data-layout', 'page')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByText('Usuários', { selector: '.users-page-title' })).toBeNull()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(document.querySelector('[inert]')).toBeNull()
    expect(listRequests).toHaveLength(0)
  })

  it.each([1024, 1919])(
    '%i px, coberta: saem da árvore os controles e as colunas da direita',
    async (width) => {
      setWidth(width)
      renderSheet()
      const sheet = await sheetReady()
      await screen.findByRole('table')
      await waitFor(() =>
        expect(screen.getAllByRole('link', { name: 'Ver detalhes' })).toHaveLength(2),
      )

      expect(sheet.closest('[data-layout]')).toHaveAttribute('data-layout', 'covered')
      expect(sheet.closest('[data-list]')).toHaveAttribute('data-list', 'context')

      // fora da árvore, com aria-hidden e inert juntos
      expect(screen.queryByRole('button', { name: /novo usuário/i })).not.toBeInTheDocument()
      expect(
        screen.queryByPlaceholderText(/buscar/i)?.closest('[aria-hidden="true"]'),
      ).toHaveAttribute('inert')
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Próxima página' })).not.toBeInTheDocument()
      expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
        '',
        'Nome',
        'Email',
        'Perfil',
      ])
      for (const hidden of document.querySelectorAll('[aria-hidden="true"]:not(svg)')) {
        expect(hidden).toHaveAttribute('inert')
      }

      // seguem na árvore: os olhos, e Nome, Email e Perfil como texto
      const row = screen.getByRole('row', { name: /bob@test\.com/ })
      expect(within(row).getByRole('link', { name: 'Ver detalhes' })).toBeInTheDocument()
      expect(within(row).getAllByRole('cell')).toHaveLength(4)

      // um só botão cujo nome contém "Excluir", o da ficha
      const deleteButtons = screen.getAllByRole('button', { name: /excluir/i })
      expect(deleteButtons).toHaveLength(1)
      expect(sheet).toContainElement(deleteButtons[0])
    },
  )

  it('1920 px, ancorada: a lista fica viva, nada sai da árvore', async () => {
    setWidth(1920)
    renderSheet()
    const sheet = await sheetReady()
    await screen.findByRole('table')
    await waitFor(() =>
      expect(screen.getAllByRole('link', { name: 'Ver detalhes' })).toHaveLength(2),
    )

    expect(sheet.closest('[data-layout]')).toHaveAttribute('data-layout', 'docked')
    expect(sheet.closest('[data-list]')).toBeNull()
    expect(document.querySelector('[inert]')).toBeNull()
    expect(screen.getByRole('button', { name: /novo usuário/i })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader')).toHaveLength(8)
    expect(screen.getAllByRole('button', { name: /excluir/i })).toHaveLength(3)
  })

  it.each([
    [1023, 'flush', true],
    [1024, 'right', false],
    [1919, 'right', false],
    [1920, 'docked', false],
  ])(
    '%i px: a borda da ficha é "%s"; os rótulos sobem sobre o valor só na página inteira (%s)',
    async (width, edge, stacked) => {
      setWidth(width)
      renderSheet()
      const sheet = await sheetReady()

      expect(sheet).toHaveAttribute('data-edge', edge)
      // "Informações" and "Datas": each list of pairs follows the drawing
      const lists = sheet.querySelectorAll('dl')
      expect(lists).toHaveLength(2)
      for (const list of lists) expect(list.hasAttribute('data-stacked')).toBe(stacked)
    },
  )

  it('um h1 só, o nome na ficha; "Usuários" deixa de ser heading; a ficha é região, não diálogo', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    await screen.findByRole('table')

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent('Alice Silva')
    expect(sheet).toContainElement(headings[0])
    expect(screen.getByText('Usuários', { selector: '.users-page-title' }).tagName).toBe('DIV')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a linha da pessoa aberta é marcada; sem ela na página, nenhuma linha é marcada', async () => {
    setWidth(1280)
    renderSheet()
    await sheetReady()
    const row = await screen.findByRole('row', { name: /alice@test\.com/ })
    expect(row).toHaveClass('users-row-open')
    expect(screen.getByRole('row', { name: /bob@test\.com/ })).not.toHaveClass('users-row-open')
  })

  it('redimensionar troca o desenho sem remontar a ficha: o texto da edição sobrevive', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Editar' }))
    await userEvent.clear(screen.getByLabelText('Nome'))
    await userEvent.type(screen.getByLabelText('Nome'), 'Texto em curso')

    for (const width of [1920, 800, 1440]) {
      setWidth(width)
      expect(screen.getByLabelText('Nome')).toHaveValue('Texto em curso')
    }
    expect(screen.getByRole('region', { name: SHEET })).toBe(sheet)
  })

  it('se a leitura da lista falha, ancorada: a tabela de pé com a frase e o botão vivo, sem o vazio', async () => {
    server.use(http.get(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 500 })))
    setWidth(1920)
    renderSheet()
    await sheetReady()

    const table = await screen.findByRole('table')
    expect(await within(table).findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os dados.',
    )
    expect(within(table).getAllByRole('columnheader')).toHaveLength(8)
    expect(screen.getByPlaceholderText(/buscar/i)).toBeInTheDocument()
    expect(screen.getByText('Usuários', { selector: '.users-page-title' })).toBeInTheDocument()
    expect(screen.queryByText('Nenhum usuário encontrado')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Próxima página' })).not.toBeInTheDocument()
    expect(document.querySelector('[inert]')).toBeNull()

    // the button works: it reads the list again
    const before = listRequests.length
    server.use(
      http.get(`${API_BASE}/users`, ({ request }) => {
        listRequests.push(new URL(request.url))
        return HttpResponse.json({ users: [alice, bob], total: 2 })
      }),
    )
    await userEvent.click(within(table).getByRole('button', { name: 'Tentar de novo' }))
    await screen.findByRole('row', { name: /bob@test\.com/ })
    expect(listRequests.length).toBe(before + 1)
  })

  it('se a leitura da lista falha, coberta: a frase fica, apagada, e o botão sai da árvore e do Tab', async () => {
    server.use(http.get(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 500 })))
    setWidth(1280)
    renderSheet()
    await sheetReady()

    const phrase = await screen.findByText('Não foi possível carregar os dados.')
    expect(phrase.closest('table')).not.toBeNull()
    expect(phrase).toHaveClass('text-muted-foreground')
    expect(phrase).not.toHaveClass('text-destructive')
    // the list under a covered sheet is context: its failure is not announced as an alert
    expect(phrase).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    const button = screen.getByText('Tentar de novo').closest('button')!
    expect(button.closest('[aria-hidden="true"]')).toHaveAttribute('inert')
    for (const hidden of document.querySelectorAll('[aria-hidden="true"]:not(svg)')) {
      expect(hidden).toHaveAttribute('inert')
    }
    expect(screen.queryByText('Nenhum usuário encontrado')).not.toBeInTheDocument()
  })
})

describe('a memória da lista sob a ficha', () => {
  it('com a memória vazia, a lista mostra o estado sem origem, e mostrar não grava', async () => {
    setWidth(1280)
    renderSheet()
    await sheetReady()
    await screen.findByRole('table')
    await waitFor(() => expect(listRequests.length).toBeGreaterThan(0))

    const params = listRequests[0].searchParams
    expect(params.get('page')).toBe('1')
    expect(params.get('perPage')).toBe('10')
    expect(params.get('search')).toBeNull()
    expect(params.get('role')).toBeNull()
    expect(params.get('showDeleted')).toBe('false')
    expect(listMemory.get()).toBeNull()
  })

  it('com memória, a lista mostra o estado de onde a pessoa veio', async () => {
    listMemory.set(FROM_LIST)
    setWidth(1280)
    renderSheet()
    await sheetReady()
    await waitFor(() => expect(listRequests.length).toBeGreaterThan(0))

    const params = listRequests[0].searchParams
    expect(params.get('page')).toBe('2')
    expect(params.get('perPage')).toBe('20')
    expect(params.get('search')).toBe('ali')
    expect(params.get('role')).toBe('MEMBER')
    expect(params.get('showDeleted')).toBe('true')
  })

  it('na ancorada, filtrar muda a lista e a memória, e o endereço não muda', async () => {
    setWidth(1920)
    const { router: testRouter } = renderSheet()
    await sheetReady()
    await screen.findByRole('table')

    const [roleSelect] = screen.getAllByRole('combobox')
    fireEvent.click(roleSelect)
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))

    expect(listMemory.get()).toEqual({ page: 1, perPage: 10, role: 'ADMIN', status: 'active' })
    await waitFor(() => expect(listRequests.at(-1)?.searchParams.get('role')).toBe('ADMIN'))
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(testRouter.state.location.href).toBe('/users/user-1')
  })

  it('na ancorada, trocar os itens por página grava a memória e a preferência', async () => {
    setWidth(1920)
    renderSheet()
    await sheetReady()
    await screen.findByRole('table')

    fireEvent.click(await screen.findByRole('combobox', { name: 'Itens por página' }))
    fireEvent.click(await screen.findByRole('option', { name: '50 por página' }))

    expect(listMemory.get()).toEqual({ page: 1, perPage: 50, status: 'active' })
    expect(useUIPreferencesStore.getState().usersPerPage).toBe(50)
  })
})

describe('"Voltar", o Esc e a volta depois de excluir', () => {
  it('sem memória, "Voltar" e o Esc levam ao destino de hoje', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()

    expect(within(sheet).getByRole('link', { name: 'Voltar' })).toHaveAttribute(
      'href',
      '/users?page=1&perPage=10&status=active',
    )
    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({ to: '/users', search: NO_ORIGIN })
    expect(takeReturnFocus()).toEqual({ kind: 'row', userId: 'user-1' })
  })

  it('com memória, "Voltar" e o Esc devolvem página, itens, busca, perfil e status', async () => {
    listMemory.set(FROM_LIST)
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()

    const href = within(sheet).getByRole('link', { name: 'Voltar' }).getAttribute('href')!
    const params = new URL(href, 'http://localhost').searchParams
    expect(Object.fromEntries(params)).toEqual({
      page: '2',
      perPage: '20',
      role: 'MEMBER',
      search: 'ali',
      status: 'all',
    })

    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({ to: '/users', search: FROM_LIST })
  })

  it('a trilha "Usuários" fica como hoje: vai a /users sem parâmetros', async () => {
    listMemory.set(FROM_LIST)
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    expect(within(sheet).getByRole('link', { name: 'Usuários' })).toHaveAttribute('href', '/users')
  })

  it('o Esc vale na página inteira, sem lista', async () => {
    setWidth(390)
    renderSheet()
    await sheetReady()
    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({ to: '/users', search: NO_ORIGIN })
  })

  it('com um diálogo aberto, o Esc fecha o diálogo e a ficha fica; o toque seguinte fecha a ficha', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Alterar Perfil' }))
    await screen.findByRole('dialog')

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()

    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).toHaveBeenCalledTimes(1)
  })

  it('com a edição aberta, o Esc não fecha a ficha nem cancela a edição', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Editar' }))
    await userEvent.type(screen.getByLabelText('Nome'), ' Lima')

    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Nome')).toHaveValue('Alice Silva Lima')
  })

  it('com o cursor num campo de texto (a busca da lista viva), o Esc não fecha a ficha', async () => {
    setWidth(1920)
    renderSheet()
    await sheetReady()
    const search = await screen.findByPlaceholderText('Buscar por nome ou email...')
    await userEvent.type(search, 'ali')

    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(search).toHaveValue('ali')

    // out of the field the key closes the sheet, as before
    await userEvent.click(screen.getByRole('heading', { level: 1 }))
    await userEvent.keyboard('{Escape}')
    expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({ to: '/users', search: NO_ORIGIN })
  })

  it('excluir pela ficha volta com o estado da memória, e o foco vai ao título', async () => {
    listMemory.set(FROM_LIST)
    server.use(
      http.delete(`${API_BASE}/users/user-1`, () => new HttpResponse(null, { status: 204 })),
    )
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()

    await userEvent.click(within(sheet).getByRole('button', { name: 'Excluir' }))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    )

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: FROM_LIST,
        ignoreBlocker: true,
      }),
    )
    expect(takeReturnFocus()).toEqual({ kind: 'title' })
  })
})

describe('excluir pela lixeira da lista, na ancorada', () => {
  beforeEach(() => {
    server.use(http.delete(`${API_BASE}/users/:id`, () => new HttpResponse(null, { status: 204 })))
  })

  async function deleteByTrash(email: RegExp, name: string) {
    const row = await screen.findByRole('row', { name: email })
    await userEvent.click(within(row).getByRole('button', { name: 'Excluir' }))
    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(`Tem certeza que deseja excluir ${name}?`)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  }

  it('outra pessoa: a ficha fica aberta, sem navegar', async () => {
    setWidth(1920)
    renderSheet()
    await sheetReady()

    await deleteByTrash(/bob@test\.com/, 'Bob Souza')

    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: SHEET })).toBeInTheDocument()
  })

  it('a pessoa aberta: o mesmo destino de excluir pela ficha', async () => {
    setWidth(1920)
    renderSheet()
    await sheetReady()

    await deleteByTrash(/alice@test\.com/, 'Alice Silva')

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: NO_ORIGIN,
        ignoreBlocker: true,
      }),
    )
    expect(takeReturnFocus()).toEqual({ kind: 'title' })
  })
})

describe('o foco e a troca de pessoa', () => {
  it('ao abrir, o foco vai ao título da ficha', async () => {
    setWidth(1280)
    renderSheet()
    await sheetReady()

    const title = screen.getByRole('heading', { level: 1 })
    expect(title).toHaveFocus()
    expect(title).toHaveAttribute('tabindex', '-1')
  })

  it('o olho de outra linha abre a outra pessoa, e a memória não muda', async () => {
    listMemory.set(FROM_LIST)
    setWidth(1280)
    renderSheet()
    await sheetReady()
    const row = await screen.findByRole('row', { name: /bob@test\.com/ })

    expect(within(row).getByRole('link', { name: 'Ver detalhes' })).toHaveAttribute(
      'href',
      '/users/user-2',
    )
    expect(listMemory.get()).toEqual(FROM_LIST)
  })

  it('trocando de pessoa, o foco volta ao título', async () => {
    server.use(http.get(`${API_BASE}/users/user-2`, () => HttpResponse.json({ user: bob })))
    setWidth(1280)
    // here the parameter comes from the test router, so the navigation re-renders the sheet
    vi.mocked(Route.useParams).mockImplementation(
      () => useParams({ strict: false }) as { id: string },
    )
    const view = renderSheet()
    await sheetReady()
    const row = await screen.findByRole('row', { name: /bob@test\.com/ })
    within(row).getByRole('link', { name: 'Ver detalhes' }).focus()

    await act(() => view.router.navigate({ to: '/users/$id', params: { id: 'user-2' } }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bob'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('trocar de pessoa com a edição aberta: a edição não segue para a outra pessoa', async () => {
    let releaseBob: () => void = () => {}
    const bobHeld = new Promise<void>((resolve) => {
      releaseBob = resolve
    })
    const saved: string[] = []
    server.use(
      http.get(`${API_BASE}/users/user-2`, async () => {
        await bobHeld
        return HttpResponse.json({ user: bob })
      }),
      http.patch(`${API_BASE}/users/:id`, ({ params }) => {
        saved.push(String(params.id))
        return HttpResponse.json({ user: bob })
      }),
    )
    setWidth(1280)
    vi.mocked(Route.useParams).mockImplementation(
      () => useParams({ strict: false }) as { id: string },
    )
    const view = renderSheet()
    const sheet = await sheetReady()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Editar' }))
    await userEvent.clear(screen.getByLabelText('Nome'))
    await userEvent.type(screen.getByLabelText('Nome'), 'Texto de Alice')

    // something was changed: the exit asks first, and here the answer is to discard
    void view.router.navigate({ to: '/users/$id', params: { id: 'user-2' } })
    const ask = await screen.findByRole('alertdialog')
    await userEvent.click(within(ask).getByRole('button', { name: 'Descartar' }))
    await waitFor(() => expect(view.router.state.location.pathname).toBe('/users/user-2'))

    // while the other person is still being read, nothing of the first one can be saved
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar' })).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('Texto de Alice')).not.toBeInTheDocument()

    releaseBob()
    const other = screen.getByRole('region', { name: SHEET })
    await within(other).findByText('bob@test.com')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    expect(within(other).getByRole('button', { name: 'Editar' })).toBeInTheDocument()
    expect(saved).toEqual([])
  })

  describe('sair com a edição aberta', () => {
    async function openEdit() {
      server.use(http.get(`${API_BASE}/users/user-2`, () => HttpResponse.json({ user: bob })))
      setWidth(1280)
      vi.mocked(Route.useParams).mockImplementation(
        () => useParams({ strict: false }) as { id: string },
      )
      const view = renderSheet()
      const sheet = await sheetReady()
      await userEvent.click(within(sheet).getByRole('button', { name: 'Editar' }))
      return { view, sheet }
    }
    const eyeOfBob = async () =>
      within(await screen.findByRole('row', { name: /bob@test\.com/ })).getByRole('link', {
        name: 'Ver detalhes',
      })

    it('com algo mudado, o olho de outra pessoa pergunta antes; "Continuar editando" mantém tudo', async () => {
      const { view } = await openEdit()
      await userEvent.type(screen.getByLabelText('Nome'), ' Lima')

      await userEvent.click(await eyeOfBob())
      const ask = await screen.findByRole('alertdialog')
      expect(ask).toHaveTextContent('Descartar as alterações?')
      expect(view.router.state.location.pathname).toBe('/users/user-1')

      await userEvent.click(within(ask).getByRole('button', { name: 'Continuar editando' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      expect(view.router.state.location.pathname).toBe('/users/user-1')
      expect(screen.getByLabelText('Nome')).toHaveValue('Alice Silva Lima')
    })

    it('com algo mudado, "Descartar" segue para a outra pessoa, sem a edição', async () => {
      const { view } = await openEdit()
      await userEvent.type(screen.getByLabelText('Email'), 'x')

      await userEvent.click(await eyeOfBob())
      const ask = await screen.findByRole('alertdialog')
      await userEvent.click(within(ask).getByRole('button', { name: 'Descartar' }))

      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users/user-2'))
      await waitFor(() =>
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bob'),
      )
      expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    })

    it('sem mudança, troca direto, sem perguntar', async () => {
      const { view } = await openEdit()

      await userEvent.click(await eyeOfBob())
      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users/user-2'))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('o texto mudado e desfeito à mão não conta como mudança', async () => {
      const { view } = await openEdit()
      await userEvent.type(screen.getByLabelText('Nome'), 'x{Backspace}')

      await userEvent.click(await eyeOfBob())
      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users/user-2'))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('"Voltar" e a trilha perguntam do mesmo jeito; desistir não guarda o alvo de foco', async () => {
      const { view, sheet } = await openEdit()
      await userEvent.type(screen.getByLabelText('Nome'), ' Lima')

      await userEvent.click(within(sheet).getByRole('link', { name: 'Voltar' }))
      let ask = await screen.findByRole('alertdialog')
      await userEvent.click(within(ask).getByRole('button', { name: 'Continuar editando' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      expect(view.router.state.location.pathname).toBe('/users/user-1')
      expect(takeReturnFocus()).toBeNull()

      await userEvent.click(within(sheet).getByRole('link', { name: 'Usuários' }))
      ask = await screen.findByRole('alertdialog')
      await userEvent.click(within(ask).getByRole('button', { name: 'Descartar' }))
      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users'))
    })

    it('"Voltar" e "Descartar": o foco segue marcado para o olho da linha', async () => {
      const { view, sheet } = await openEdit()
      await userEvent.type(screen.getByLabelText('Nome'), ' Lima')

      await userEvent.click(within(sheet).getByRole('link', { name: 'Voltar' }))
      const ask = await screen.findByRole('alertdialog')
      await userEvent.click(within(ask).getByRole('button', { name: 'Descartar' }))
      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users'))
      expect(takeReturnFocus()).toEqual({ kind: 'row', userId: 'user-1' })
    })

    it('com a sessão encerrada, a ida ao login não é segurada', async () => {
      const { view } = await openEdit()
      await userEvent.type(screen.getByLabelText('Nome'), ' Lima')

      // any other address of the test router stands for the login
      act(() => useAuthStore.getState().clearSession())
      act(() => view.router.history.push('/users'))
      await waitFor(() => expect(view.router.state.location.pathname).toBe('/users'))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })
  })

  it('"Voltar" aberto em outra aba não guarda o alvo de foco desta', async () => {
    setWidth(1280)
    renderSheet()
    const sheet = await sheetReady()
    const back = within(sheet).getByRole('link', { name: 'Voltar' })
    // cancelled after React has seen it, so jsdom does not try to load the address
    const cancel = (event: Event) => event.preventDefault()
    document.addEventListener('click', cancel)

    try {
      fireEvent.click(back, { ctrlKey: true })
      expect(takeReturnFocus()).toBeNull()
      fireEvent.click(back, { button: 1 })
      expect(takeReturnFocus()).toBeNull()

      fireEvent.click(back)
      expect(takeReturnFocus()).toEqual({ kind: 'row', userId: 'user-1' })
    } finally {
      document.removeEventListener('click', cancel)
    }
  })
})
