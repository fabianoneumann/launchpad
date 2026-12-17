import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { onlineManager } from '@tanstack/react-query'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/', () => ({
  Route: { useSearch: vi.fn() },
}))

import { router } from '@/app/router'
import { Route } from '@/app/routes/_layout/users/'
import { listMemory, takeReturnFocus } from '../lib/list-memory'
const { UsersPage } = await import('./UsersPage')

const API_BASE = 'http://localhost:3333'

// The first render of a file pays for the lazy imports: give the async queries room.
configure({ asyncUtilTimeout: 5000 })

const READ_ERROR = 'Não foi possível carregar os dados.'
const FORBIDDEN = 'Você não tem permissão para acessar esta página'
const OUT_OF_RANGE = 'Esta página está fora do intervalo.'
const EMPTY = 'Nenhum usuário encontrado'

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

const SEARCH = { page: 1, perPage: 20, status: 'active' as const }

type Answer = number | { users: unknown[]; total: number }
type Step = Answer | { hold: Answer }

const OK: Answer = { users: [alice], total: 1 }
/** The answer comes only after `release()`. */
const hold = (answer: Answer): Step => ({ hold: answer })

/** What the list answers, in order; the last answer repeats. */
function listAnswers(...steps: Step[]) {
  const state = { calls: 0, release: () => {} }
  const respond = (answer: Answer) =>
    typeof answer === 'number'
      ? HttpResponse.json(null, { status: answer })
      : HttpResponse.json(answer)
  server.use(
    http.get(`${API_BASE}/users`, async () => {
      const step = steps[Math.min(state.calls, steps.length - 1)]
      state.calls += 1
      if (typeof step === 'object' && 'hold' in step) {
        await new Promise<void>((resolve) => {
          state.release = resolve
        })
        return respond(step.hold)
      }
      return respond(step)
    }),
  )
  return state
}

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

const title = () => screen.getByRole('heading', { level: 1, name: 'Usuários' })
const retryButton = () => screen.getByRole('button', { name: 'Tentar de novo' })
const footer = () => screen.queryByRole('button', { name: 'Próxima página' })

beforeEach(() => {
  listMemory.clear()
  takeReturnFocus()
  vi.mocked(router.navigate).mockClear()
  vi.mocked(Route.useSearch).mockReturnValue(SEARCH)
})

afterEach(() => {
  onlineManager.setOnline(true)
})

describe('a lista decide o estado da região', () => {
  it('500: a frase de erro com "Tentar de novo", nunca o vazio, e sem rodapé', async () => {
    listAnswers(500)
    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(READ_ERROR)
    expect(alert.closest('tr')).toContainElement(retryButton())
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
    expect(footer()).not.toBeInTheDocument()
    // the header of the table stands, and the page keeps its title, its button and its filters
    expect(screen.getAllByRole('columnheader')).toHaveLength(8)
    expect(screen.getByRole('button', { name: 'Novo Usuário' })).toBeEnabled()
    expect(screen.getByRole('textbox', { name: 'Busca' })).toBeEnabled()
  })

  it('403: a frase de permissão, sem botão na região, nunca o vazio, e sem rodapé', async () => {
    listAnswers(403)
    renderPage()

    const row = (await screen.findByText(FORBIDDEN)).closest('tr')!
    expect(within(row).getByRole('status')).toHaveTextContent(FORBIDDEN)
    expect(within(row).queryByRole('button')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(footer()).not.toBeInTheDocument()
  })

  it('página além da última (lista vazia, total maior que zero): o fora do intervalo, com o rodapé', async () => {
    vi.mocked(Route.useSearch).mockReturnValue({ ...SEARCH, page: 3, perPage: 10 })
    listAnswers({ users: [], total: 11 })
    renderPage()

    const phrase = await screen.findByText(OUT_OF_RANGE)
    expect(phrase).toHaveAttribute('role', 'status')
    expect(screen.getByText('3 / 2')).toBeInTheDocument()
    expect(screen.getByText('11 resultados')).toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
    expect(within(phrase.closest('tr')!).queryByRole('button')).toBeNull()
  })

  it('total zero: o vazio, com as duas frases como dois elementos na mesma linha, e sem rodapé', async () => {
    listAnswers({ users: [], total: 0 })
    renderPage()

    const phrase = await screen.findByText(EMPTY)
    const hint = screen.getByText('Tente ajustar os filtros.')
    expect(hint).not.toBe(phrase)
    expect(hint.closest('tr')).toBe(phrase.closest('tr'))
    expect(phrase).toHaveAttribute('role', 'status')
    expect(document.querySelector('tbody svg')).toBeNull()
    expect(footer()).not.toBeInTheDocument()
  })

  it('espera: tantas linhas quantos os itens por página, fora da árvore, com aria-busy', async () => {
    vi.mocked(Route.useSearch).mockReturnValue({ ...SEARCH, perPage: 50 })
    const list = listAnswers(hold(OK))
    renderPage()

    const table = await screen.findByRole('table')
    await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'true'))
    expect(document.querySelectorAll('tbody tr')).toHaveLength(50)
    // only the header is a row of the tree
    expect(screen.getAllByRole('row')).toHaveLength(1)
    expect(footer()).not.toBeInTheDocument()

    list.release()
    await screen.findByText('Alice Silva')
    expect(table).not.toHaveAttribute('aria-busy')
  })
})

describe('"Tentar de novo"', () => {
  it('repete a leitura uma vez e mostra a espera até a resposta', async () => {
    const list = listAnswers(500, hold(OK))
    renderPage()
    await screen.findByRole('alert')
    expect(list.calls).toBe(1)
    // the button does not take the focus when it appears
    expect(retryButton()).not.toHaveFocus()

    await userEvent.click(retryButton())

    const table = screen.getByRole('table')
    await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'true'))
    expect(list.calls).toBe(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(document.querySelector('tbody .animate-pulse')).toBeInTheDocument()
    // neither the address nor the filters were touched
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()

    list.release()
    await screen.findByText('Alice Silva')
    expect(list.calls).toBe(2)
  })

  it('falhando de novo, volta a frase com o botão', async () => {
    const list = listAnswers(500)
    renderPage()
    await screen.findByRole('alert')

    await userEvent.click(retryButton())

    await waitFor(() => expect(list.calls).toBe(2))
    expect(await screen.findByRole('alert')).toHaveTextContent(READ_ERROR)
    expect(retryButton()).toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('pelo teclado: o foco vai ao título durante a espera e fica nele quando dá certo', async () => {
    const list = listAnswers(500, hold(OK))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(title()).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()

    list.release()
    await screen.findByText('Alice Silva')
    expect(title()).toHaveFocus()
  })

  it('pelo teclado: falhando de novo, o foco volta ao botão', async () => {
    const list = listAnswers(500, hold(500))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(title()).toHaveFocus())

    list.release()
    await screen.findByRole('alert')
    await waitFor(() => expect(retryButton()).toHaveFocus())
  })

  it('falhando de novo com o foco já em outro lugar, o botão não o toma', async () => {
    const list = listAnswers(500, hold(500))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(title()).toHaveFocus())
    const search = screen.getByRole('textbox', { name: 'Busca' })
    search.focus()

    list.release()
    await screen.findByRole('alert')
    await screen.findByRole('button', { name: 'Tentar de novo' })
    // the effect that would give the focus back has run by now
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(search).toHaveFocus()
    expect(retryButton()).not.toHaveFocus()
  })

  // issue #98, decision 6: the rows on screen stay when the reading made again fails
  it('com linhas na tela, a releitura que falha deixa as linhas, e uma linha avisa com "Tentar de novo"', async () => {
    const list = listAnswers(
      OK,
      500,
      hold({ users: [alice, { ...alice, id: 'user-2', name: 'Bob' }], total: 2 }),
    )
    const { queryClient } = renderPage()
    await screen.findByText('Alice Silva')

    await queryClient.invalidateQueries()
    const line = await screen.findByRole('alert')
    expect(line).toHaveTextContent('Não foi possível atualizar os dados.')
    expect(line.closest('table')).toBeNull()
    expect(screen.getByText('Alice Silva')).toBeInTheDocument()
    expect(footer()).toBeInTheDocument()

    // the new try reads with the rows on screen: no wait, and the line stays until the answer
    await userEvent.click(retryButton())
    const table = screen.getByRole('table')
    expect(table).not.toHaveAttribute('aria-busy')
    expect(screen.getByText('Alice Silva')).toBeInTheDocument()
    expect(list.calls).toBe(3)

    list.release()
    await screen.findByText('Bob')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('sem rede, a leitura fica parada: a região espera, e não diz que a lista é vazia', () => {
  it('na primeira leitura', async () => {
    onlineManager.setOnline(false)
    const list = listAnswers(OK)
    renderPage()

    const table = await screen.findByRole('table')
    await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'true'))
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
    expect(list.calls).toBe(0)

    onlineManager.setOnline(true)
    await screen.findByText('Alice Silva')
  })

  it('depois de "Tentar de novo"', async () => {
    listAnswers(500, OK)
    renderPage()
    await screen.findByRole('alert')

    onlineManager.setOnline(false)
    await userEvent.click(retryButton())

    const table = screen.getByRole('table')
    await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'true'))
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()

    onlineManager.setOnline(true)
    await screen.findByText('Alice Silva')
  })
})
