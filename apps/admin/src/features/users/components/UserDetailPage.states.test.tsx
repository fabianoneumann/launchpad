import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { onlineManager, QueryClient } from '@tanstack/react-query'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/$id', () => ({
  Route: { useParams: vi.fn() },
}))

import { router } from '@/app/router'
import { Route } from '@/app/routes/_layout/users/$id'
import { listMemory, takeReturnFocus } from '../lib/list-memory'
const { UserDetailPage } = await import('./UserDetailPage')

const API_BASE = 'http://localhost:3333'

// The first render of a file pays for the lazy imports: give the async queries room.
configure({ asyncUtilTimeout: 5000 })

const SHEET = 'Ficha do usuário'
const READ_ERROR = 'Não foi possível carregar os dados.'
const FORBIDDEN = 'Você não tem permissão para acessar esta página'
const UNAVAILABLE = 'Este usuário não está disponível.'
const SENTENCES = [READ_ERROR, FORBIDDEN, UNAVAILABLE]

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

type Answer = number | 'network' | { user: typeof alice }
type Step = Answer | { hold: Answer }

const OK: Answer = { user: alice }
/** The answer comes only after `release()`. */
const hold = (answer: Answer): Step => ({ hold: answer })

/** What the reading of the sheet answers, in order; the last answer repeats. */
function sheetAnswers(...steps: Step[]) {
  const state = { calls: 0, release: () => {} }
  const respond = (answer: Answer) =>
    answer === 'network'
      ? HttpResponse.error()
      : typeof answer === 'number'
        ? HttpResponse.json({ message: 'erro' }, { status: answer })
        : HttpResponse.json(answer)
  server.use(
    http.get(`${API_BASE}/users/user-1`, async () => {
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

function renderPage(queryClient?: QueryClient) {
  const userDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users/$id',
    component: UserDetailPage,
  })
  const usersRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'users',
    component: () => null,
  })
  return renderWithRouter({
    initialPath: '/users/user-1',
    routes: [userDetailRoute, usersRoute],
    queryClient,
  })
}

const sheet = () => screen.getByRole('region', { name: SHEET })
const title = () => screen.getByRole('heading', { level: 1 })
const retryButton = () => screen.getByRole('button', { name: 'Tentar de novo' })
const actions = () =>
  screen.queryAllByRole('button', { name: /^(editar|alterar perfil|excluir)$/i })

function expectNoRecord() {
  expect(sheet().querySelector('dl')).toBeNull()
  expect(sheet()).not.toHaveTextContent('—')
  expect(sheet()).not.toHaveTextContent('...')
  expect(actions()).toHaveLength(0)
}

beforeEach(() => {
  listMemory.clear()
  takeReturnFocus()
  vi.mocked(Route.useParams).mockReturnValue({ id: 'user-1' })
  vi.mocked(router.navigate).mockClear()
})

afterEach(() => {
  onlineManager.setOnline(true)
})

describe('a ficha decide o estado da região', () => {
  it('espera: aria-busy, os rótulos de pé com uma barra por valor, nenhum "—", nenhum "..." e nenhum dos três botões', async () => {
    const reading = sheetAnswers(hold(OK))
    renderPage()

    const region = await screen.findByRole('region', { name: SHEET })
    expect(region).toHaveAttribute('aria-busy', 'true')
    expect(region).not.toHaveTextContent('—')
    expect(region).not.toHaveTextContent('...')
    expect(actions()).toHaveLength(0)
    expect(title()).toHaveAccessibleName('Usuário')
    expect(screen.getByText('Informações')).toBeInTheDocument()
    expect(screen.getByText('Datas')).toBeInTheDocument()
    expect(region.querySelectorAll('dt')).toHaveLength(9)
    // one bar in the place of each value, two in the header, all out of the accessibility tree
    const bars = [...region.querySelectorAll('.user-sheet-wait')]
    expect(bars).toHaveLength(11)
    expect(region.querySelectorAll('dd .user-sheet-wait')).toHaveLength(9)
    for (const bar of bars) expect(bar.closest('[aria-hidden="true"]')).not.toBeNull()
    for (const sentence of SENTENCES) expect(screen.queryByText(sentence)).not.toBeInTheDocument()

    reading.release()
    await screen.findByText('alice@test.com')
    expect(region).not.toHaveAttribute('aria-busy')
    expect(region.querySelector('.user-sheet-wait')).toBeNull()
  })

  it.each([
    ['na espera', hold(OK)],
    ['no erro de leitura', 500],
  ] as const)(
    '%s, o lugar dos três botões fica guardado pelos próprios botões, fora da árvore e do Tab',
    async (_when, step) => {
      const reading = sheetAnswers(step, OK)
      renderPage()
      const region = await screen.findByRole('region', { name: SHEET })
      if (step === 500) await screen.findByRole('alert')

      // the room is kept by the three buttons themselves, so it follows their letter and labels
      const kept = region.querySelector('.user-sheet-actions[aria-hidden="true"]')
      expect(kept).not.toBeNull()
      expect(kept).toHaveAttribute('inert')
      expect([...kept!.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
        'Editar',
        'Alterar Perfil',
        'Excluir',
      ])
      expect(actions()).toHaveLength(0)

      if (step === 500) await userEvent.click(retryButton())
      else reading.release()
      await screen.findByText('alice@test.com')
      expect(region.querySelector('.user-sheet-actions[aria-hidden="true"]')).toBeNull()
      expect(actions()).toHaveLength(3)
    },
  )

  it('"Excluir" é o contorno com a letra em perigo; "Editar" e "Alterar Perfil", o contorno comum', async () => {
    sheetAnswers(OK)
    renderPage()
    await screen.findByText('alice@test.com')

    const variant = (name: string) =>
      within(sheet()).getByRole('button', { name }).getAttribute('data-variant')
    expect(variant('Excluir')).toBe('outline-danger')
    expect(variant('Editar')).toBe('outline')
    expect(variant('Alterar Perfil')).toBe('outline')
  })

  it('sem rede, a primeira leitura fica parada: a ficha espera', async () => {
    onlineManager.setOnline(false)
    const reading = sheetAnswers(OK)
    renderPage()

    const region = await screen.findByRole('region', { name: SHEET })
    expect(region).toHaveAttribute('aria-busy', 'true')
    expect(reading.calls).toBe(0)

    onlineManager.setOnline(true)
    await screen.findByText('alice@test.com')
  })

  it.each([404, 400])(
    '%i: "Este usuário não está disponível.", com a trilha e "Voltar", sem títulos de seção, sem pares e sem botão',
    async (status) => {
      sheetAnswers(status)
      renderPage()

      const phrase = await screen.findByText(UNAVAILABLE)
      expect(phrase).toHaveAttribute('role', 'status')
      expect(sheet()).toContainElement(phrase)
      expectNoRecord()
      expect(title()).toHaveTextContent('Usuário')
      expect(within(sheet()).getByRole('link', { name: 'Usuários' })).toBeInTheDocument()
      expect(within(sheet()).getByRole('link', { name: 'Voltar' })).toBeInTheDocument()
      expect(screen.queryByText('Informações')).not.toBeInTheDocument()
      expect(screen.queryByText('Datas')).not.toBeInTheDocument()
      expect(sheet().querySelector('hr')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(sheet()).not.toHaveAttribute('aria-busy')
    },
  )

  it('403: a frase de permissão, em texto comum, sem títulos de seção e sem botão', async () => {
    sheetAnswers(403)
    renderPage()

    const phrase = await screen.findByText(FORBIDDEN)
    expect(phrase).toHaveAttribute('role', 'status')
    expect(phrase).not.toHaveClass('text-destructive')
    expectNoRecord()
    expect(title()).toHaveTextContent('Usuário')
    expect(screen.queryByText('Informações')).not.toBeInTheDocument()
    expect(screen.queryByText('Datas')).not.toBeInTheDocument()
    expect(sheet().querySelector('hr')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([500, 'network'] as const)(
    '%s: a frase de erro em perigo com "Tentar de novo", os dois títulos de seção de pé e nenhum par',
    async (answer) => {
      sheetAnswers(answer)
      renderPage()

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(READ_ERROR)
      expect(alert).toHaveClass('text-destructive')
      expect(sheet()).toContainElement(alert)
      expect(sheet()).toContainElement(retryButton())
      expect(retryButton()).not.toHaveFocus()
      expect(retryButton().querySelector('svg')).toBeNull()
      expectNoRecord()
      expect(title()).toHaveTextContent('Usuário')
      expect(screen.getByText('Informações')).toBeInTheDocument()
      expect(screen.getByText('Datas')).toBeInTheDocument()
      expect(sheet().querySelector('hr')).not.toBeNull()
      expect(within(sheet()).getByRole('link', { name: 'Voltar' })).toBeInTheDocument()
    },
  )

  it.each([404, 500])(
    'com o registro na tela, a releitura que responde %i não troca a ficha pela frase',
    async (status) => {
      const reading = sheetAnswers(OK, status)
      const { queryClient } = renderPage()
      await screen.findByText('alice@test.com')

      await queryClient.invalidateQueries({ queryKey: ['users'] }).catch(() => {})
      await waitFor(() => expect(reading.calls).toBe(2))
      await waitFor(() =>
        expect(queryClient.getQueryState(['users', 'user-1'])?.status).toBe('error'),
      )

      expect(screen.getByText('alice@test.com')).toBeInTheDocument()
      expect(title()).toHaveTextContent('Alice Silva')
      for (const sentence of SENTENCES) expect(screen.queryByText(sentence)).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Editar' })).toBeInTheDocument()
      expect(sheet()).not.toHaveAttribute('aria-busy')
    },
  )

  // issue #98, decision 6
  it('com o registro na tela, a releitura que falha deixa a ficha, e uma linha avisa sob o cabeçalho', async () => {
    const reading = sheetAnswers(OK, 500, OK)
    const user = userEvent.setup()
    const { queryClient } = renderPage()
    await screen.findByText('alice@test.com')

    await queryClient.invalidateQueries({ queryKey: ['users'] }).catch(() => {})
    await waitFor(() => expect(reading.calls).toBe(2))

    const line = await within(sheet()).findByRole('alert')
    expect(line).toHaveTextContent('Não foi possível atualizar os dados.')
    const back = within(sheet()).getByRole('link', { name: 'Voltar' })
    const informations = within(sheet()).getByText('Informações')
    expect(back.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      line.compareDocumentPosition(informations) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByText('alice@test.com')).toBeInTheDocument()

    // "Tentar de novo" reads again with the record on screen, and the line goes
    await user.click(within(sheet()).getByRole('button', { name: 'Tentar de novo' }))
    expect(sheet()).not.toHaveAttribute('aria-busy')
    await waitFor(() => expect(within(sheet()).queryByRole('alert')).toBeNull())
    expect(reading.calls).toBe(3)
    expect(screen.getByText('alice@test.com')).toBeInTheDocument()
  })

  it('com a frase do 404 na tela, uma releitura de fundo não a troca pela espera', async () => {
    const reading = sheetAnswers(404, hold(404))
    const { queryClient } = renderPage()
    await screen.findByText(UNAVAILABLE)

    void queryClient.invalidateQueries({ queryKey: ['users'] })
    await waitFor(() => expect(reading.calls).toBe(2))

    expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument()
    expect(sheet()).not.toHaveAttribute('aria-busy')
    expect(sheet().querySelector('.user-sheet-wait')).toBeNull()
    reading.release()
  })

  it('o h1 é um só, e o mesmo elemento da espera ao dado; o foco fica nele', async () => {
    const reading = sheetAnswers(hold(OK))
    renderPage()

    await screen.findByRole('region', { name: SHEET })
    const before = title()
    await waitFor(() => expect(before).toHaveFocus())

    reading.release()
    await screen.findByText('alice@test.com')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(title()).toBe(before)
    expect(title()).toHaveTextContent('Alice Silva')
    expect(title()).toHaveFocus()
  })

  it.each([404, 403, 500])(
    '%i: o foco vai ao título ao abrir, e o h1 é o da espera',
    async (status) => {
      const reading = sheetAnswers(hold(status))
      renderPage()

      await screen.findByRole('region', { name: SHEET })
      const before = title()
      reading.release()
      await waitFor(() => expect(sheet()).not.toHaveAttribute('aria-busy'))
      await screen.findByText(
        status === 404 ? UNAVAILABLE : status === 403 ? FORBIDDEN : READ_ERROR,
      )
      expect(title()).toBe(before)
      expect(title()).toHaveFocus()
    },
  )

  it('com a exclusão confirmada e a releitura respondendo 404, a frase do "não disponível" não aparece', async () => {
    const reading = sheetAnswers(OK, 404)
    server.use(
      http.delete(`${API_BASE}/users/user-1`, () => new HttpResponse(null, { status: 204 })),
    )
    const { queryClient } = renderPage()
    await screen.findByText('alice@test.com')

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    await userEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Excluir' }),
    )

    await waitFor(() => expect(vi.mocked(router.navigate)).toHaveBeenCalled())
    await waitFor(() => expect(reading.calls).toBe(2))
    await waitFor(() =>
      expect(queryClient.getQueryState(['users', 'user-1'])?.status).toBe('error'),
    )
    expect(screen.queryByText(UNAVAILABLE)).not.toBeInTheDocument()
    expect(title()).toHaveTextContent('Alice Silva')
  })
})

describe('a leitura da ficha e a repetição automática', () => {
  const repeating = () =>
    new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } })

  it.each([400, 403, 404])('%i não se repete, mesmo com um cliente que repete', async (status) => {
    const reading = sheetAnswers(status)
    renderPage(repeating())

    await screen.findByText(status === 403 ? FORBIDDEN : UNAVAILABLE)
    expect(reading.calls).toBe(1)
  })

  it('500 segue a repetição do cliente: duas chamadas com o que repete uma vez', async () => {
    const reading = sheetAnswers(500)
    renderPage(repeating())

    await screen.findByRole('alert')
    expect(reading.calls).toBe(2)
  })

  it('500 com o cliente dos testes, que não repete: uma chamada só', async () => {
    const reading = sheetAnswers(500)
    renderPage()

    await screen.findByRole('alert')
    expect(reading.calls).toBe(1)
  })
})

describe('"Tentar de novo" da ficha', () => {
  it('faz uma leitura nova e mostra a espera até a resposta, sem mudar o endereço', async () => {
    const reading = sheetAnswers(500, hold(OK))
    const { router: memoryRouter } = renderPage()
    await screen.findByRole('alert')
    expect(reading.calls).toBe(1)

    await userEvent.click(retryButton())

    await waitFor(() => expect(sheet()).toHaveAttribute('aria-busy', 'true'))
    expect(reading.calls).toBe(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
    expect(sheet().querySelectorAll('dd .user-sheet-wait')).toHaveLength(9)
    expect(vi.mocked(router.navigate)).not.toHaveBeenCalled()
    expect(memoryRouter.state.location.pathname).toBe('/users/user-1')

    reading.release()
    await screen.findByText('alice@test.com')
    expect(reading.calls).toBe(2)
  })

  it('falhando de novo, volta a frase com o botão', async () => {
    const reading = sheetAnswers(500)
    renderPage()
    await screen.findByRole('alert')

    await userEvent.click(retryButton())

    await waitFor(() => expect(reading.calls).toBe(2))
    expect(await screen.findByRole('alert')).toHaveTextContent(READ_ERROR)
    expect(retryButton()).toBeInTheDocument()
  })

  it('pelo teclado: o foco vai ao título durante a espera e fica nele quando dá certo', async () => {
    const reading = sheetAnswers(500, hold(OK))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')

    await waitFor(() => expect(title()).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()

    reading.release()
    await screen.findByText('alice@test.com')
    expect(title()).toHaveFocus()
  })

  it('pelo teclado: falhando de novo, o foco volta ao botão', async () => {
    const reading = sheetAnswers(500, hold(500))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(title()).toHaveFocus())

    reading.release()
    await screen.findByRole('alert')
    await waitFor(() => expect(retryButton()).toHaveFocus())
  })

  it('falhando de novo com o foco já em outro lugar, o botão não o toma', async () => {
    const reading = sheetAnswers(500, hold(500))
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(title()).toHaveFocus())
    const back = within(sheet()).getByRole('link', { name: 'Voltar' })
    back.focus()

    reading.release()
    await screen.findByRole('alert')
    await screen.findByRole('button', { name: 'Tentar de novo' })
    // the effect that would give the focus back has run by now
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(back).toHaveFocus()
    expect(retryButton()).not.toHaveFocus()
  })

  it.each([
    ['o registro', OK, 'Alice Silva'],
    ['a frase do 404', 404, 'Usuário'],
  ] as const)(
    'com o foco no botão, uma releitura de fundo que traz %s leva o foco ao título',
    async (_what, answer, heading) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      sheetAnswers(500, answer)
      renderPage(client)
      await screen.findByRole('alert')
      retryButton().focus()

      await client.invalidateQueries({ queryKey: ['users'] })

      await waitFor(() => expect(title()).toHaveTextContent(heading))
      expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument()
      await waitFor(() => expect(title()).toHaveFocus())
    },
  )
})

describe('sair dos estados sem registro', () => {
  it.each([
    [404, UNAVAILABLE],
    [403, FORBIDDEN],
    [500, READ_ERROR],
  ] as const)(
    '%i: o Esc leva à lista, e "Voltar" e a trilha são os de sempre',
    async (status, sentence) => {
      sheetAnswers(status)
      renderPage()
      await screen.findByText(sentence)

      const back = within(sheet()).getByRole('link', { name: 'Voltar' })
      expect(back).toHaveAttribute('href', '/users?page=1&perPage=10&status=active')
      expect(within(sheet()).getByRole('link', { name: 'Usuários' })).toHaveAttribute(
        'href',
        '/users',
      )

      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(vi.mocked(router.navigate)).toHaveBeenCalledWith({
        to: '/users',
        search: { page: 1, perPage: 10, status: 'active' },
      })
    },
  )

  it.each([
    [404, UNAVAILABLE, ['Voltar']],
    [403, FORBIDDEN, ['Voltar']],
    [500, READ_ERROR, ['Voltar', 'Tentar de novo']],
  ] as const)(
    '%i: do título, o Tab passa só por "Voltar" e pelo que o estado tem; antes do título, a trilha',
    async (status, sentence, order) => {
      sheetAnswers(status)
      renderPage()
      await screen.findByText(sentence)
      await waitFor(() => expect(title()).toHaveFocus())

      const seen: string[] = []
      for (let i = 0; i < order.length; i += 1) {
        await userEvent.tab()
        seen.push(document.activeElement?.textContent ?? '')
      }
      expect(seen).toEqual([...order])
      await userEvent.tab()
      expect(sheet()).not.toContainElement(document.activeElement as HTMLElement)

      title().focus()
      await userEvent.tab({ shift: true })
      expect(document.activeElement).toBe(within(sheet()).getByRole('link', { name: 'Usuários' }))
    },
  )
})

describe('o diálogo de alterar perfil', () => {
  it('o seletor tem o nome acessível "Perfil"', async () => {
    sheetAnswers(OK)
    renderPage()
    await screen.findByText('alice@test.com')

    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))

    expect(await screen.findByRole('combobox', { name: 'Perfil' })).toBeInTheDocument()
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
  })
})
