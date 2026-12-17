import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { server } from '@/mocks/node'
import { REGION_TEXTS } from '@/lib/region-texts'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))

const { ProfilePage } = await import('./ProfilePage')

const ME_URL = 'http://localhost:3333/auth/me'

const admin = {
  id: '1',
  name: 'Admin',
  email: 'admin@test.com',
  role: 'ADMIN' as const,
  locale: 'pt-BR',
  validated_at: '2024-01-01T00:00:00Z',
  deleted_at: null,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  return { queryClient, ...render(<ProfilePage />, { wrapper }) }
}

function inTurn(answers: Array<() => Response | Promise<Response>>) {
  const calls = { count: 0 }
  server.use(
    http.get(ME_URL, () => {
      const answer = answers[Math.min(calls.count, answers.length - 1)]
      calls.count += 1
      return answer()
    }),
  )
  return calls
}

const ok = () => HttpResponse.json({ user: admin })
const failed = () => HttpResponse.json({ message: 'erro' }, { status: 500 })
const network = () => HttpResponse.error()
const never = async () => {
  await delay('infinite')
  return HttpResponse.json({})
}

const retryButton = () => screen.getByRole('button', { name: REGION_TEXTS.retry })
const title = () => screen.getByRole('heading', { level: 1, name: 'Meu Perfil' })

beforeEach(() => {
  useAuthStore.setState({ user: admin, token: 'tok', isAuthenticated: true })
  vi.clearAllMocks()
})

describe('ProfilePage: os estados da leitura', () => {
  it('com a leitura pendente, a ficha espera: nenhum campo e nenhum dos dois botões', async () => {
    inTurn([never])
    const { container } = renderPage()

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(container.querySelectorAll('input')).toHaveLength(0)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    // the titles, the descriptions and the five labels stand, as text
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Informações pessoais',
      'Alterar senha',
    ])
    for (const text of ['Nome', 'Email', 'Senha atual', 'Nova senha', 'Confirmar nova senha']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(container.querySelectorAll('label')).toHaveLength(0)
  })

  it.each([
    ['500', failed],
    ['falha de rede', network],
  ])('com %s, a frase do erro, "Tentar de novo" e nenhum campo', async (_name, answer) => {
    inTurn([answer])
    const { container } = renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    expect(retryButton()).toBeInTheDocument()
    expect(container.querySelectorAll('input')).toHaveLength(0)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2)
  })

  it('com 403 (a leitura só pede sessão), a frase do erro com "Tentar de novo", e o foco volta ao botão', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const forbidden = () => HttpResponse.json({ message: 'proibido' }, { status: 403 })
    inTurn([
      forbidden,
      async () => {
        await held
        return forbidden()
      },
    ])
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(REGION_TEXTS.readError)
    retryButton().focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(title()).toHaveFocus())
    release()
    await waitFor(() => expect(retryButton()).toHaveFocus())
  })

  it('com o dado na tela, uma releitura que falha deixa os dois formulários, com o que foi digitado', async () => {
    inTurn([ok, failed])
    const user = userEvent.setup()
    const { queryClient } = renderPage()
    await screen.findByDisplayValue('Admin')
    await user.clear(screen.getByLabelText('Nome'))
    await user.type(screen.getByLabelText('Nome'), 'Outro Nome')
    await user.type(screen.getByLabelText('Senha atual'), 'abc')

    await queryClient.refetchQueries({ queryKey: ['profile'] })
    // the failure reached the screen before the page is asked what it shows
    await waitFor(() => expect(queryClient.getQueryState(['profile'])?.status).toBe('error'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveValue('Outro Nome')
    expect(screen.getByLabelText('Senha atual')).toHaveValue('abc')
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alterar senha' })).toBeInTheDocument()
  })

  it('o h1 de depois do dado é o mesmo elemento da espera', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    inTurn([
      async () => {
        await held
        return ok()
      },
    ])
    renderPage()
    const before = title()

    release()
    await screen.findByDisplayValue('Admin')

    expect(title()).toBe(before)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
})

describe('ProfilePage: "Tentar de novo"', () => {
  it('faz uma leitura nova, a ficha espera, e o formulário vem com o nome', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const calls = inTurn([
      failed,
      async () => {
        await held
        return ok()
      },
    ])
    const user = userEvent.setup()
    const { container } = renderPage()
    await screen.findByRole('alert')

    await user.click(retryButton())

    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).not.toBeNull())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    release()
    expect(await screen.findByDisplayValue('Admin')).toBeInTheDocument()
    expect(calls.count).toBe(2)
  })

  it('pelo teclado, o foco vai ao título e volta ao botão se a leitura falha de novo', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    inTurn([
      failed,
      async () => {
        await held
        return failed()
      },
    ])
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(title()).toHaveFocus())
    release()
    await waitFor(() => expect(retryButton()).toHaveFocus())
  })

  it('se a leitura dá certo, o foco fica no título', async () => {
    inTurn([failed, ok])
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('alert')

    retryButton().focus()
    await user.keyboard('{Enter}')

    await screen.findByDisplayValue('Admin')
    expect(title()).toHaveFocus()
  })
})
