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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { Route } from '@/app/routes/_layout/users/'
import { toast } from 'sonner'
import { listMemory, takeDeletion, takeReturnFocus } from '../lib/list-memory'
const { UsersPage } = await import('./UsersPage')

const API_BASE = 'http://localhost:3333'

configure({ asyncUtilTimeout: 5000 })

const person = (n: number) => ({
  id: `user-${n}`,
  name: `Pessoa ${n}`,
  email: `pessoa${n}@test.com`,
  role: 'MEMBER' as const,
  locale: 'pt-BR',
  validated_at: null,
  deleted_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
})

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

/** The list answers the people still there; a delete takes one away. */
function people(...ids: number[]) {
  const left = new Set(ids)
  server.use(
    http.get(`${API_BASE}/users`, () => {
      const users = [...left].map(person)
      return HttpResponse.json({ users, total: users.length })
    }),
    http.delete(`${API_BASE}/users/:id`, ({ params }) => {
      left.delete(Number(String(params.id).replace('user-', '')))
      return new HttpResponse(null, { status: 204 })
    }),
  )
}

const trashOf = (name: string) =>
  within(screen.getByRole('row', { name: new RegExp(name) })).getByRole('button', {
    name: 'Excluir',
  })

beforeEach(() => {
  vi.clearAllMocks()
  listMemory.clear()
  takeReturnFocus()
  takeDeletion()
  vi.mocked(Route.useSearch).mockReturnValue({ page: 1, perPage: 20, status: 'active' })
})

// Decision 4 of issue #98: the delete that fails is said inside the confirmation.
describe('A lista: a exclusão pela lixeira que falha', () => {
  it('diz "Erro ao excluir usuário" dentro do diálogo, que fica aberto, sem aviso flutuante', async () => {
    people(1, 2)
    server.use(http.delete(`${API_BASE}/users/:id`, () => HttpResponse.json(null, { status: 500 })))
    renderPage()
    await userEvent.click(await waitFor(() => trashOf('Pessoa 1')))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))

    const sentence = await within(dialog).findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao excluir usuário')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('cancelar depois da falha fecha o diálogo, e a frase não volta na próxima abertura', async () => {
    people(1, 2)
    server.use(http.delete(`${API_BASE}/users/:id`, () => HttpResponse.json(null, { status: 500 })))
    renderPage()
    await userEvent.click(await waitFor(() => trashOf('Pessoa 1')))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await within(dialog).findByRole('alert')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    await userEvent.click(trashOf('Pessoa 2'))
    expect(within(screen.getByRole('alertdialog')).queryByRole('alert')).toBeNull()
  })
})

// Review of issue #98 (C1): a delete on its way cannot be left by Esc, and the failure of
// one person is never said in the confirmation of another.
describe('A lista: a confirmação com a exclusão em curso', () => {
  it('o Esc não fecha a confirmação enquanto a exclusão corre; a falha aparece nela', async () => {
    people(1, 2)
    let answer: () => void = () => {}
    server.use(
      http.delete(
        `${API_BASE}/users/:id`,
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json(null, { status: 500 }))
          }),
      ),
    )
    renderPage()
    await userEvent.click(await waitFor(() => trashOf('Pessoa 1')))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled(),
    )
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    answer()
    expect(await within(screen.getByRole('alertdialog')).findByRole('alert')).toHaveTextContent(
      'Erro ao excluir usuário',
    )
  })

  it('a confirmação de outra pessoa abre sem a frase de uma falha anterior', async () => {
    people(1, 2)
    let answer: () => void = () => {}
    server.use(
      http.delete(
        `${API_BASE}/users/:id`,
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json(null, { status: 500 }))
          }),
      ),
    )
    renderPage()
    await userEvent.click(await waitFor(() => trashOf('Pessoa 1')))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    )
    // leaving while it runs, then the failure comes
    await userEvent.keyboard('{Escape}')
    answer()
    await new Promise((resolve) => setTimeout(resolve, 100))
    const still = screen.queryByRole('alertdialog')
    if (still) {
      await within(still).findByRole('alert')
      await userEvent.click(within(still).getByRole('button', { name: 'Cancelar' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    }
    await userEvent.click(trashOf('Pessoa 2'))
    const second = screen.getByRole('alertdialog')
    expect(second).toHaveTextContent('Pessoa 2')
    expect(within(second).queryByRole('alert')).toBeNull()
  })
})

// Decision 8 of issue #98: after the delete by the trash, the focus goes to the eye of the
// row that took the place of the person, or to the title when the list is left empty.
describe('A lista: o foco depois de excluir pela lixeira', () => {
  async function deleteBy(name: string) {
    await userEvent.click(await waitFor(() => trashOf(name)))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await waitFor(() => expect(screen.queryByText(name)).toBeNull())
  }
  const eyeOf = (name: string) =>
    within(screen.getByRole('row', { name: new RegExp(name) })).getByRole('link', {
      name: 'Ver detalhes',
    })

  it('vai ao olho da linha que tomou o lugar', async () => {
    people(1, 2, 3)
    renderPage()
    await deleteBy('Pessoa 1')
    await waitFor(() => expect(eyeOf('Pessoa 2')).toHaveFocus())
  })

  it('excluída a última linha, vai ao olho da nova última', async () => {
    people(1, 2, 3)
    renderPage()
    await deleteBy('Pessoa 3')
    await waitFor(() => expect(eyeOf('Pessoa 2')).toHaveFocus())
  })

  it('com a lista vazia, vai ao título', async () => {
    people(1)
    renderPage()
    await deleteBy('Pessoa 1')
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Usuários' })).toHaveFocus(),
    )
  })
})
