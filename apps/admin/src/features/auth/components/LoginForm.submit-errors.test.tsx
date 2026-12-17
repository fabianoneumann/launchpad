import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { server } from '@/mocks/node'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/login', () => ({
  Route: { useSearch: vi.fn(() => ({ redirect: undefined })) },
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const { router } = await import('@/app/router')
const { toast } = await import('sonner')
const { LoginForm } = await import('./LoginForm')

const LOGIN = 'http://localhost:3333/auth/admin/login'
const API_403 = 'Acesso não autorizado para este painel.'
const GENERIC = 'Não foi possível entrar.'

beforeEach(() => {
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false })
  vi.clearAllMocks()
})

async function submit() {
  render(<LoginForm />)
  await userEvent.type(screen.getByLabelText('E-mail'), 'user@test.com')
  await userEvent.type(screen.getByLabelText('Senha'), '123456')
  await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
}

describe('LoginForm — os erros de envio, numa frase acima do botão', () => {
  it('403: a frase é a que a API manda, como alerta, e nenhum aviso flutuante', async () => {
    server.use(http.post(LOGIN, () => HttpResponse.json({ message: API_403 }, { status: 403 })))
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(API_403)
    expect(toast.error).not.toHaveBeenCalled()
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('403: a frase da API se escreve como texto, nunca como HTML', async () => {
    server.use(
      http.post(LOGIN, () => HttpResponse.json({ message: '<b>Sem acesso</b>' }, { status: 403 })),
    )
    await submit()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('<b>Sem acesso</b>')
    expect(alert.querySelector('b')).toBeNull()
  })

  it.each([
    ['corpo vazio', () => new HttpResponse(null, { status: 403 })],
    ['corpo que não é JSON', () => new HttpResponse('proibido', { status: 403 })],
    ['message vazia', () => HttpResponse.json({ message: '  ' }, { status: 403 })],
    ['message de outro tipo', () => HttpResponse.json({ message: { a: 1 } }, { status: 403 })],
  ])('403 com %s: a frase do painel', async (_name, answer) => {
    server.use(http.post(LOGIN, answer))
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('429: a frase do limite, sem contagem nem tempo, e o corpo da API fora da tela', async () => {
    server.use(
      http.post(LOGIN, () =>
        HttpResponse.json({ message: 'Rate limit exceeded, retry in 15 minutes' }, { status: 429 }),
      ),
    )
    await submit()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Muitas tentativas. Aguarde antes de entrar novamente.')
    expect(alert.textContent).not.toMatch(/\d/)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('500: "Não foi possível entrar.", e a mensagem do servidor fora da tela', async () => {
    server.use(
      http.post(LOGIN, () => HttpResponse.json({ message: 'stack trace' }, { status: 500 })),
    )
    await submit()

    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('falha de rede: "Não foi possível entrar."', async () => {
    server.use(http.post(LOGIN, () => HttpResponse.error()))
    await submit()

    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC)
    expect(toast.error).not.toHaveBeenCalled()
  })

  // issue #98, decision 4: the 401 is a sentence next to the button too, and no toast
  it('401: "Credenciais inválidas" é a frase junto do botão, sem aviso flutuante', async () => {
    server.use(http.post(LOGIN, () => HttpResponse.json(null, { status: 401 })))
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciais inválidas')
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('a frase some ao reenviar, antes da resposta, e os campos ficam com o que foi digitado', async () => {
    let calls = 0
    server.use(
      http.post(LOGIN, async () => {
        calls += 1
        if (calls > 1) await delay(300)
        return HttpResponse.json({ message: 'erro' }, { status: 500 })
      }),
    )
    await submit()
    await screen.findByRole('alert')
    expect(screen.getByLabelText('E-mail')).toHaveValue('user@test.com')
    expect(screen.getByLabelText('Senha')).toHaveValue('123456')

    await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /entrar/i })).toBeDisabled())
    expect(screen.queryByRole('alert')).toBeNull()

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC)
    expect(screen.getByLabelText('E-mail')).toHaveValue('user@test.com')
  })

  it('a frase some também quando a validação barra o reenvio', async () => {
    server.use(http.post(LOGIN, () => HttpResponse.json({ message: 'erro' }, { status: 500 })))
    await submit()
    await screen.findByRole('alert')

    await userEvent.clear(screen.getByLabelText('Senha'))
    await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
    expect(await screen.findByText('Mínimo 6 caracteres')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('o 401 depois de uma falha troca a frase pela das credenciais', async () => {
    let calls = 0
    server.use(
      http.post(LOGIN, () => {
        calls += 1
        return HttpResponse.json({ message: 'erro' }, { status: calls === 1 ? 500 : 401 })
      }),
    )
    await submit()
    await screen.findByRole('alert')

    await userEvent.click(screen.getByRole('button', { name: /entrar/i }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Credenciais inválidas'),
    )
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe('LoginForm — a ficha de entrada', () => {
  it('tem um h1 só, e "launchpad" uma vez', () => {
    render(<LoginForm />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Entrar no painel')
    expect(screen.getAllByText('launchpad')).toHaveLength(1)
    expect(screen.getByText('Painel de administração')).toBeInTheDocument()
  })

  it('a senha abre fechada, com os nomes do olho e o autoComplete de hoje', async () => {
    render(<LoginForm />)
    const password = screen.getByLabelText('Senha')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ocultar senha' })).toBeInTheDocument()
  })
})
