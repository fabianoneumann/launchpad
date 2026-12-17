import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { server } from '@/mocks/node'
import { REGION_TEXTS } from '@/lib/region-texts'

const { DashboardPage } = await import('./DashboardPage')

const API_BASE = 'http://localhost:3333'
const STATS_URL = `${API_BASE}/users/stats`
const RECENT_URL = `${API_BASE}/users`
const EMPTY_TABLE = 'Nenhum resultado encontrado.'

const stats = { total: 42, active: 38, unvalidated: 5, byRole: { ADMIN: 2, MEMBER: 10, USER: 26 } }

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

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, ...render(<DashboardPage />, { wrapper }) }
}

const summary = () => screen.getByRole('region', { name: 'Resumo' })
const table = () => screen.getByRole('table')
const retryIn = (region: HTMLElement) =>
  within(region).getByRole('button', { name: REGION_TEXTS.retry })

/** Answers a reading with each of the given answers in turn; the last one repeats. */
function inTurn(url: string, answers: Array<() => Response | Promise<Response>>) {
  const calls = { count: 0 }
  server.use(
    http.get(url, () => {
      const answer = answers[Math.min(calls.count, answers.length - 1)]
      calls.count += 1
      return answer()
    }),
  )
  return calls
}

const ok = (body: Record<string, unknown>) => () => HttpResponse.json(body)
const status = (code: number) => () => HttpResponse.json({ message: 'erro' }, { status: code })
const network = () => HttpResponse.error()
const never = async () => {
  await delay('infinite')
  return HttpResponse.json({})
}

describe('DashboardPage: os estados do resumo', () => {
  it('com a leitura pendente, a região "Resumo" espera, sem nenhum "—"', async () => {
    inTurn(STATS_URL, [never])
    renderPage()

    expect(summary()).toHaveAttribute('aria-busy', 'true')
    expect(within(summary()).queryByText('—')).not.toBeInTheDocument()
    // the four labels stand while the values wait
    for (const label of [
      'Total de Usuários',
      'Usuários Ativos',
      'Não Validados',
      'Administradores',
    ]) {
      expect(within(summary()).getByText(label)).toBeInTheDocument()
    }
  })

  it.each([
    ['500', status(500)],
    ['falha de rede', network],
  ])('com %s, a frase do erro, com role="alert", e "Tentar de novo"', async (_name, answer) => {
    inTurn(STATS_URL, [answer])
    renderPage()

    const alert = await within(summary()).findByRole('alert')
    expect(alert).toHaveTextContent(REGION_TEXTS.readError)
    expect(retryIn(summary())).toBeInTheDocument()
    expect(within(summary()).queryByText('—')).not.toBeInTheDocument()
    expect(summary()).not.toHaveAttribute('aria-busy', 'true')
  })

  it('com 403, a frase de quem não tem permissão, com role="status", sem botão', async () => {
    inTurn(STATS_URL, [status(403)])
    renderPage()

    const phrase = await within(summary()).findByRole('status')
    expect(phrase).toHaveTextContent(REGION_TEXTS.forbidden)
    expect(within(summary()).queryByRole('button')).not.toBeInTheDocument()
    expect(within(summary()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(summary()).queryByText('—')).not.toBeInTheDocument()
  })

  it('com o dado, quatro pares; o número que não veio diz "—"', async () => {
    inTurn(STATS_URL, [ok({ ...stats, unvalidated: null })])
    renderPage()

    await within(summary()).findByText('42')
    const terms = within(summary()).getAllByRole('term')
    expect(terms.map((term) => term.textContent)).toEqual([
      'Total de Usuários',
      'Usuários Ativos',
      'Não Validados',
      'Administradores',
    ])
    const values = within(summary()).getAllByRole('definition')
    expect(values.map((value) => value.textContent)).toEqual(['42', '38', '—', '2'])
    expect(summary().querySelector('dl svg')).toBeNull()
  })

  it('com números na tela, uma releitura que falha põe a frase do erro no lugar dos pares', async () => {
    inTurn(STATS_URL, [ok(stats), status(500)])
    const { queryClient } = renderPage()
    await within(summary()).findByText('42')

    await queryClient.refetchQueries({ queryKey: ['dashboard', 'stats'] })

    expect(await within(summary()).findByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    expect(within(summary()).queryByText('42')).not.toBeInTheDocument()
  })

  it('com a frase do 403 na tela, uma releitura de fundo não a troca pela espera', async () => {
    const calls = inTurn(STATS_URL, [status(403), never])
    const { queryClient } = renderPage()
    await within(summary()).findByText(REGION_TEXTS.forbidden)

    void queryClient.refetchQueries({ queryKey: ['dashboard', 'stats'] })
    await waitFor(() => expect(calls.count).toBe(2))

    expect(within(summary()).getByText(REGION_TEXTS.forbidden)).toBeInTheDocument()
    expect(summary()).not.toHaveAttribute('aria-busy', 'true')
  })

  it('o h1 é o mesmo elemento na espera, no erro e com o dado', async () => {
    inTurn(STATS_URL, [status(500), ok(stats)])
    const user = userEvent.setup()
    renderPage()
    const title = screen.getByRole('heading', { level: 1, name: 'Dashboard' })

    await within(summary()).findByRole('alert')
    expect(screen.getByRole('heading', { level: 1 })).toBe(title)
    await user.click(retryIn(summary()))
    await within(summary()).findByText('42')
    expect(screen.getByRole('heading', { level: 1 })).toBe(title)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
})

describe('DashboardPage: "Tentar de novo" do resumo', () => {
  it('faz uma leitura nova só do resumo, e a região espera enquanto ela não responde', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const statsCalls = inTurn(STATS_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json(stats)
      },
    ])
    const recentCalls = inTurn(RECENT_URL, [ok({ users: [alice], total: 1 })])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')
    await within(table()).findByText('Alice Silva')

    await user.click(retryIn(summary()))

    await waitFor(() => expect(summary()).toHaveAttribute('aria-busy', 'true'))
    expect(within(summary()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(summary()).queryByRole('button')).not.toBeInTheDocument()
    release()
    await within(summary()).findByText('42')
    expect(statsCalls.count).toBe(2)
    expect(recentCalls.count).toBe(1)
  })

  it('se a leitura falha de novo, a frase volta', async () => {
    const calls = inTurn(STATS_URL, [status(500), status(500)])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')

    await user.click(retryIn(summary()))

    await waitFor(() => expect(calls.count).toBe(2))
    expect(await within(summary()).findByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
  })

  it('pelo teclado, o foco vai ao título enquanto a região espera e volta ao botão se a leitura falha', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    inTurn(STATS_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      },
    ])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')

    retryIn(summary()).focus()
    await user.keyboard('{Enter}')

    const title = screen.getByRole('heading', { level: 1 })
    await waitFor(() => expect(title).toHaveFocus())
    release()
    await waitFor(() => expect(retryIn(summary())).toHaveFocus())
  })

  it('se a leitura dá certo, o foco fica no título', async () => {
    inTurn(STATS_URL, [status(500), ok(stats)])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')

    retryIn(summary()).focus()
    await user.keyboard('{Enter}')

    await within(summary()).findByText('42')
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it('se a pessoa levou o foco a outro lugar, o botão não o toma de volta', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const calls = inTurn(STATS_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      },
    ])
    const user = userEvent.setup()
    render(<button type="button">outro lugar</button>)
    renderPage()
    await within(summary()).findByRole('alert')

    retryIn(summary()).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(calls.count).toBe(2))
    const elsewhere = screen.getByRole('button', { name: 'outro lugar' })
    elsewhere.focus()
    release()

    await within(summary()).findByRole('alert')
    expect(elsewhere).toHaveFocus()
  })

  it('se a pessoa clicou numa área vazia durante a espera, o botão não toma o foco do body', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const calls = inTurn(STATS_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      },
    ])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')

    retryIn(summary()).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus())
    await waitFor(() => expect(calls.count).toBe(2))
    // a click on nothing: the title loses the focus to no element, and the body has it
    await user.click(document.body)
    expect(document.body).toHaveFocus()
    release()

    await within(summary()).findByRole('alert')
    expect(document.body).toHaveFocus()
  })

  it('depois de um "Tentar de novo" que falhou, uma releitura de fundo não leva a região à espera', async () => {
    const calls = inTurn(STATS_URL, [status(500), status(500), never])
    const user = userEvent.setup()
    const { queryClient } = renderPage()
    await within(summary()).findByRole('alert')
    await user.click(retryIn(summary()))
    await waitFor(() => expect(calls.count).toBe(2))
    await within(summary()).findByRole('alert')

    void queryClient.refetchQueries({ queryKey: ['dashboard', 'stats'] })
    await waitFor(() => expect(calls.count).toBe(3))

    expect(within(summary()).getByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    expect(summary()).not.toHaveAttribute('aria-busy', 'true')
  })

  it('com o foco no botão, se uma releitura de fundo dá certo e ele some, o foco vai ao título', async () => {
    inTurn(STATS_URL, [status(500), ok(stats)])
    const { queryClient } = renderPage()
    await within(summary()).findByRole('alert')
    retryIn(summary()).focus()

    await queryClient.refetchQueries({ queryKey: ['dashboard', 'stats'] })

    await within(summary()).findByText('42')
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus())
  })
})

describe('DashboardPage: os estados da tabela de recentes', () => {
  it('com a leitura pendente, a tabela espera', async () => {
    inTurn(RECENT_URL, [never])
    renderPage()

    expect(table()).toHaveAttribute('aria-busy', 'true')
    expect(within(table()).queryByText(EMPTY_TABLE)).not.toBeInTheDocument()
  })

  it.each([
    ['500', status(500)],
    ['falha de rede', network],
  ])('com %s, a frase do erro e "Tentar de novo", e não o vazio', async (_name, answer) => {
    inTurn(RECENT_URL, [answer])
    renderPage()

    const alert = await within(table()).findByRole('alert')
    expect(alert).toHaveTextContent(REGION_TEXTS.readError)
    expect(retryIn(table())).toBeInTheDocument()
    expect(within(table()).queryByText(EMPTY_TABLE)).not.toBeInTheDocument()
  })

  it('com 403, a frase de quem não tem permissão, sem botão, e não o vazio', async () => {
    inTurn(RECENT_URL, [status(403)])
    renderPage()

    expect(await within(table()).findByText(REGION_TEXTS.forbidden)).toBeInTheDocument()
    expect(within(table()).queryByRole('button')).not.toBeInTheDocument()
    expect(within(table()).queryByText(EMPTY_TABLE)).not.toBeInTheDocument()
  })

  it('o vazio só quando a leitura respondeu sem ninguém', async () => {
    inTurn(RECENT_URL, [ok({ users: [], total: 0 })])
    renderPage()

    expect(await within(table()).findByText(EMPTY_TABLE)).toBeInTheDocument()
  })

  it('com linhas na tela, uma releitura que falha põe a frase do erro no lugar delas', async () => {
    inTurn(RECENT_URL, [ok({ users: [alice], total: 1 }), status(500)])
    const { queryClient } = renderPage()
    await within(table()).findByText('Alice Silva')

    await queryClient.refetchQueries({ queryKey: ['dashboard', 'recent-users'] })

    expect(await within(table()).findByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    expect(within(table()).queryByText('Alice Silva')).not.toBeInTheDocument()
  })

  it('com a frase do erro e sem dado, uma releitura de fundo não troca a frase pelas linhas de espera', async () => {
    const calls = inTurn(RECENT_URL, [status(500), never])
    const { queryClient } = renderPage()
    await within(table()).findByRole('alert')

    void queryClient.refetchQueries({ queryKey: ['dashboard', 'recent-users'] })
    await waitFor(() => expect(calls.count).toBe(2))

    expect(within(table()).getByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    expect(table()).not.toHaveAttribute('aria-busy', 'true')
  })

  it('"Tentar de novo" repete só a leitura dos recentes, e traz as linhas', async () => {
    const statsCalls = inTurn(STATS_URL, [ok(stats)])
    const recentCalls = inTurn(RECENT_URL, [status(500), ok({ users: [alice], total: 1 })])
    const user = userEvent.setup()
    renderPage()
    await within(table()).findByRole('alert')
    await within(summary()).findByText('42')

    await user.click(retryIn(table()))

    await within(table()).findByText('Alice Silva')
    expect(recentCalls.count).toBe(2)
    expect(statsCalls.count).toBe(1)
  })

  it('pelo teclado, o foco vai ao título e volta ao botão da tabela se a leitura falha de novo', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    inTurn(RECENT_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      },
    ])
    const user = userEvent.setup()
    renderPage()
    await within(table()).findByRole('alert')

    retryIn(table()).focus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus())
    expect(table()).toHaveAttribute('aria-busy', 'true')
    release()
    await waitFor(() => expect(retryIn(table())).toHaveFocus())
  })

  it('com as duas regiões em erro, cada "Tentar de novo" repete só a leitura dele', async () => {
    const statsCalls = inTurn(STATS_URL, [status(500)])
    const recentCalls = inTurn(RECENT_URL, [status(500)])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')
    await within(table()).findByRole('alert')

    await user.click(retryIn(summary()))
    await waitFor(() => expect(statsCalls.count).toBe(2))
    await within(summary()).findByRole('alert')
    expect(recentCalls.count).toBe(1)

    await user.click(retryIn(table()))
    await waitFor(() => expect(recentCalls.count).toBe(2))
    await within(table()).findByRole('alert')
    expect(statsCalls.count).toBe(2)
  })

  it('pelo teclado: se a janela perde o foco durante a espera, o botão o recebe de volta quando a leitura falha', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    inTurn(RECENT_URL, [
      status(500),
      async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      },
    ])
    const user = userEvent.setup()
    renderPage()
    await within(table()).findByRole('alert')
    const title = screen.getByRole('heading', { level: 1 })

    retryIn(table()).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(title).toHaveFocus())
    // the window loses the focus (another window, another tab): the browser says focusout
    // with no element to go to, and the page keeps its active element
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    title.dispatchEvent(new FocusEvent('focusout', { relatedTarget: null }))
    hasFocus.mockRestore()

    release()
    await waitFor(() => expect(retryIn(table())).toHaveFocus())
  })

  it('pelo teclado, nas duas regiões: a que falha primeiro não toma o foco da que a pessoa usou por último', async () => {
    const hold = () => {
      let release = () => {}
      const held = new Promise<void>((resolve) => (release = resolve))
      const answer = async () => {
        await held
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      }
      return { answer, release: () => release() }
    }
    const statsHold = hold()
    const recentHold = hold()
    inTurn(STATS_URL, [status(500), statsHold.answer])
    inTurn(RECENT_URL, [status(500), recentHold.answer])
    const user = userEvent.setup()
    renderPage()
    await within(summary()).findByRole('alert')
    await within(table()).findByRole('alert')
    const title = screen.getByRole('heading', { level: 1 })

    // the summary first: the focus goes to the title while it waits
    retryIn(summary()).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(title).toHaveFocus())
    // then the person goes on to the table and asks it again too
    await user.tab()
    expect(retryIn(table())).toHaveFocus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(title).toHaveFocus())

    // the summary fails first: the focus stays on the title, owed to the table
    statsHold.release()
    await within(summary()).findByRole('alert')
    expect(title).toHaveFocus()
    recentHold.release()
    await waitFor(() => expect(retryIn(table())).toHaveFocus())
  })
})

describe('DashboardPage: os títulos e o gráfico', () => {
  it('dois títulos de seção, e um h1 só', async () => {
    renderPage()

    const sections = screen.getAllByRole('heading', { level: 2 })
    expect(sections.map((heading) => heading.textContent)).toEqual([
      'Novos usuários por mês',
      'Usuários Recentes',
    ])
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('a seção do gráfico tem nome, "Dados de exemplo" e os seis pares de mês e valor em texto', async () => {
    renderPage()

    const section = screen.getByRole('region', { name: 'Novos usuários por mês' })
    expect(within(section).getByText('Dados de exemplo')).toBeInTheDocument()
    const items = within(section).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Nov: 12',
      'Dez: 19',
      'Jan: 8',
      'Fev: 24',
      'Mar: 17',
      'Abr: 31',
    ])
  })

  it('a região dos recentes é nomeada pelo título dela', async () => {
    renderPage()

    const recent = screen.getByRole('region', { name: 'Usuários Recentes' })
    expect(within(recent).getByRole('table')).toBeInTheDocument()
  })
})
