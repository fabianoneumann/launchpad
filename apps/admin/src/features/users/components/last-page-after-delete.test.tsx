import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/', () => ({
  Route: { useSearch: vi.fn() },
}))
vi.mock('@/app/routes/_layout/users/$id', () => ({
  Route: { useParams: vi.fn() },
}))

import { router } from '@/app/router'
import { Route as UsersRoute } from '@/app/routes/_layout/users/'
import { Route as SheetRoute } from '@/app/routes/_layout/users/$id'
import {
  listMemory,
  markDeletion,
  peekDeletion,
  takeDeletion,
  takeReturnFocus,
} from '../lib/list-memory'
const { UsersPage } = await import('./UsersPage')
const { UserSheetPage } = await import('./UserSheetPage')

// Issue #76: deleting the only person of the last page left the list on a page that no
// longer exists (an empty table and a footer like "3 / 2").

const API_BASE = 'http://localhost:3333'

configure({ asyncUtilTimeout: 3000 })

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

const LAST_PAGE = { page: 3, perPage: 10, role: undefined, search: 'a', status: 'active' as const }

const originalWidth = window.innerWidth
let listRequests: URL[] = []
let deleted = false

/** The list has 21 people, ten per page: `last` is alone on page 3 until someone is deleted. */
function listOf21(last: typeof alice, totalAfterDelete = 20) {
  return http.get(`${API_BASE}/users`, ({ request }) => {
    const url = new URL(request.url)
    listRequests.push(url)
    const page = Number(url.searchParams.get('page'))
    if (deleted) {
      return HttpResponse.json({
        users: page === 3 || totalAfterDelete === 0 ? [] : [alice],
        total: totalAfterDelete,
      })
    }
    return HttpResponse.json({ users: page === 3 ? [last] : [alice], total: 21 })
  })
}

function deleteAnswers() {
  return http.delete(`${API_BASE}/users/:id`, () => {
    deleted = true
    return new HttpResponse(null, { status: 204 })
  })
}

function setWidth(width: number) {
  act(() => {
    window.innerWidth = width
    window.dispatchEvent(new Event('resize'))
  })
}

function renderUsers() {
  const usersRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users',
    component: UsersPage,
  })
  const detailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users/$id',
    component: () => null,
  })
  return renderWithRouter({ initialPath: '/users', routes: [usersRoute, detailRoute] })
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

async function deleteByTrash(email: RegExp) {
  const row = await screen.findByRole('row', { name: email })
  await userEvent.click(within(row).getByRole('button', { name: 'Excluir' }))
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
  )
}

beforeEach(() => {
  listRequests = []
  deleted = false
  listMemory.clear()
  takeReturnFocus()
  takeDeletion()
  vi.mocked(router.navigate).mockClear()
  vi.mocked(UsersRoute.useSearch).mockReturnValue(LAST_PAGE)
  vi.mocked(SheetRoute.useParams).mockReturnValue({ id: 'user-1' })
  useAuthStore.setState({
    user: { id: 'admin-1', name: 'Admin', email: 'admin@test.com', role: 'ADMIN', locale: 'pt-BR' },
    token: 'token',
    isAuthenticated: true,
  })
  server.use(http.get(`${API_BASE}/users/user-1`, () => HttpResponse.json({ user: alice })))
})

afterEach(() => {
  window.innerWidth = originalWidth
})

describe('excluir a única pessoa da última página (issue 76)', () => {
  it('pela lixeira em /users: a lista vai para a última página, trocando a entrada do histórico', async () => {
    server.use(listOf21(bob), deleteAnswers())
    renderUsers()

    await deleteByTrash(/bob@test\.com/)

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { ...LAST_PAGE, page: 2 },
        replace: true,
      }),
    )
    expect(vi.mocked(router.navigate)).toHaveBeenCalledTimes(1)
  })

  it('pela lixeira em /users: a frase do fora do intervalo não chega a ser desenhada', async () => {
    server.use(listOf21(bob), deleteAnswers())
    renderUsers()
    // every text the page draws from here on, however briefly
    let drawn = false
    const observer = new MutationObserver(() => {
      if (document.body.textContent?.includes('Esta página está fora do intervalo.')) drawn = true
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })

    await deleteByTrash(/bob@test\.com/)
    await waitFor(() => expect(vi.mocked(router.navigate)).toHaveBeenCalledTimes(1))
    observer.disconnect()

    expect(drawn).toBe(false)
    // the region waits meanwhile
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
  })

  it('pelo "Excluir" da ficha: a ficha deixa a marca e volta ao estado da memória', async () => {
    listMemory.set(LAST_PAGE)
    server.use(listOf21(alice), deleteAnswers())
    setWidth(1280)
    renderSheet()
    const sheet = await screen.findByRole('region', { name: 'Ficha do usuário' })
    await within(sheet).findByText('alice@test.com')

    await userEvent.click(within(sheet).getByRole('button', { name: 'Excluir' }))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    )

    // the destination does not change: the state of the memory, with the old page
    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { page: 3, perPage: 10, search: 'a', status: 'active' },
        ignoreBlocker: true,
      }),
    )
    // the list under the sheet reads again, and leaves the mark for the list of /users
    await waitFor(() =>
      expect(listRequests.filter((u) => u.searchParams.get('page') === '3').length).toBe(2),
    )
    expect(listMemory.get()).toMatchObject({ page: 3 })
    expect(takeDeletion()).toMatchObject({ userId: 'user-1' })
  })

  it('pelo "Excluir" da ficha: a lista que chega com a marca e a página além da última vai para a última', async () => {
    deleted = true
    markDeletion('user-1')
    server.use(listOf21(alice))
    renderUsers()

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { ...LAST_PAGE, page: 2 },
        replace: true,
      }),
    )
    // consumed by that reading
    expect(takeDeletion()).toBeNull()
  })

  it('pela lixeira da lista viva, na ancorada: grava a memória com a última página, sem navegar', async () => {
    listMemory.set({ page: 3, perPage: 10, status: 'active' })
    server.use(listOf21(bob), deleteAnswers())
    setWidth(1920)
    renderSheet()
    await screen.findByRole('region', { name: 'Ficha do usuário' })

    await deleteByTrash(/bob@test\.com/)

    await waitFor(() =>
      expect(listMemory.get()).toEqual({ page: 2, perPage: 10, status: 'active' }),
    )
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(screen.getByRole('region', { name: 'Ficha do usuário' })).toBeInTheDocument()
    expect(takeDeletion()).toBeNull()
  })

  it('pela lixeira da lista viva, a pessoa aberta: o destino de sempre, e a marca segue para /users', async () => {
    listMemory.set({ page: 3, perPage: 10, status: 'active' })
    server.use(listOf21(alice), deleteAnswers())
    setWidth(1920)
    renderSheet()
    await screen.findByRole('region', { name: 'Ficha do usuário' })

    await deleteByTrash(/alice@test\.com/)

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { page: 3, perPage: 10, status: 'active' },
        ignoreBlocker: true,
      }),
    )
    await waitFor(() =>
      expect(listRequests.filter((u) => u.searchParams.get('page') === '3').length).toBe(2),
    )
    expect(listMemory.get()).toEqual({ page: 3, perPage: 10, status: 'active' })
    expect(takeDeletion()).toMatchObject({ userId: 'user-1' })
  })

  it('com o total em zero: vai para a página 1, onde aparece o vazio de sempre', async () => {
    vi.mocked(UsersRoute.useSearch).mockReturnValue({ ...LAST_PAGE, page: 2 })
    server.use(
      http.get(`${API_BASE}/users`, () =>
        HttpResponse.json(deleted ? { users: [], total: 0 } : { users: [bob], total: 11 }),
      ),
      deleteAnswers(),
    )
    renderUsers()

    await deleteByTrash(/bob@test\.com/)

    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { ...LAST_PAGE, page: 1 },
        replace: true,
      }),
    )
    expect(await screen.findByText('Nenhum usuário encontrado')).toBeInTheDocument()
  })

  it('a página além da última, sem exclusão antes: diz que está fora do intervalo, sem navegar', async () => {
    deleted = true
    server.use(listOf21(alice))
    renderUsers()

    expect(await screen.findByText('3 / 2')).toBeInTheDocument()
    expect(screen.getByText('Esta página está fora do intervalo.')).toBeInTheDocument()
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
  })

  it('a leitura depois da exclusão falha: a marca acaba ali, sem corrigir a página', async () => {
    server.use(
      http.get(`${API_BASE}/users`, () =>
        deleted
          ? HttpResponse.json({ message: 'erro' }, { status: 500 })
          : HttpResponse.json({ users: [bob], total: 21 }),
      ),
      deleteAnswers(),
    )
    renderUsers()

    await deleteByTrash(/bob@test\.com/)

    await waitFor(() => expect(peekDeletion()).toBeNull())
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
  })

  it('pelo "Excluir" da ficha, com a resposta lenta: as ações ficam desabilitadas e a saída não pergunta nada', async () => {
    let answer: () => void = () => {}
    server.use(
      listOf21(alice),
      http.delete(`${API_BASE}/users/:id`, async () => {
        await new Promise<void>((resolve) => {
          answer = resolve
        })
        deleted = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    setWidth(1280)
    renderSheet()
    const sheet = await screen.findByRole('region', { name: 'Ficha do usuário' })
    await within(sheet).findByText('alice@test.com')

    await userEvent.click(within(sheet).getByRole('button', { name: 'Excluir' }))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    )

    // while the delete runs nobody starts an edit on the person being deleted; the
    // confirmation stays open over the sheet until the answer (issue #98), so the sheet is
    // out of the accessibility tree meanwhile
    const hidden = { hidden: true }
    await waitFor(() =>
      expect(within(sheet).getByRole('button', { name: 'Editar', ...hidden })).toBeDisabled(),
    )
    expect(within(sheet).getByRole('button', { name: 'Alterar Perfil', ...hidden })).toBeDisabled()
    expect(within(sheet).getByRole('button', { name: 'Excluir', ...hidden })).toBeDisabled()

    answer()
    await waitFor(() =>
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith(
        expect.objectContaining({ to: '/users', ignoreBlocker: true }),
      ),
    )
  })
})
