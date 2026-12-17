import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/reset-password', () => ({
  Route: { useSearch: vi.fn() },
}))

import { Route } from '@/app/routes/reset-password'
const { ResetPasswordForm } = await import('./ResetPasswordForm')

function renderForm(token = 'um-token') {
  vi.mocked(Route.useSearch).mockReturnValue({ token })
  return renderWithRouter({
    initialPath: '/reset-password',
    routes: [
      createRoute({
        getParentRoute: () => rootRoute,
        path: 'reset-password',
        component: ResetPasswordForm,
      }),
      createRoute({ getParentRoute: () => rootRoute, path: 'login', component: () => null }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: 'forgot-password',
        component: () => null,
      }),
    ],
  })
}

const RESET = 'http://localhost:3333/auth/password/reset'
const SENTENCE = 'Não foi possível redefinir a senha.'

async function send() {
  await userEvent.type(await screen.findByLabelText('Nova senha'), 'minhasenha123')
  await userEvent.type(screen.getByLabelText('Confirmar senha'), 'minhasenha123')
  await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }))
}

describe('ResetPasswordForm — o título', () => {
  it('"Redefinir senha" é o h1 da tela, e o único, no formulário e sem token', async () => {
    const first = renderForm()
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Redefinir senha')
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    first.unmount()

    renderForm('')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Redefinir senha')
  })
})

describe('ResetPasswordForm — a falha que não é de link', () => {
  it.each([
    ['500', () => HttpResponse.json({ message: 'erro interno' }, { status: 500 })],
    ['429', () => HttpResponse.json({ message: 'Rate limit exceeded' }, { status: 429 })],
    ['falha de rede', () => HttpResponse.error()],
  ])(
    'com %s: a frase como alerta, os campos de pé, e nenhum "link inválido"',
    async (_n, answer) => {
      server.use(http.patch(RESET, answer))
      renderForm()
      await send()

      expect((await screen.findByRole('alert')).textContent).toBe(SENTENCE)
      expect(screen.getByLabelText('Nova senha')).toHaveValue('minhasenha123')
      expect(screen.getByLabelText('Confirmar senha')).toHaveValue('minhasenha123')
      expect(screen.queryByText(/inválido ou expirado/i)).toBeNull()
    },
  )

  it('a frase some ao reenviar, antes da resposta, e o 400 que vem depois leva ao link inválido', async () => {
    let calls = 0
    server.use(
      http.patch(RESET, async () => {
        calls += 1
        if (calls > 1) await delay(300)
        return new HttpResponse(null, { status: calls === 1 ? 500 : 400 })
      }),
    )
    renderForm()
    await send()
    await screen.findByRole('alert')

    await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }))
    // the form is still on the screen, being sent: the sentence is already gone
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /redefinir senha/i })).toBeDisabled(),
    )
    expect(screen.queryByRole('alert')).toBeNull()

    expect(await screen.findByText('Link inválido ou expirado')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('link', { name: 'Solicitar novo link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    )
  })

  it('a frase some também quando a validação barra o reenvio', async () => {
    server.use(http.patch(RESET, () => new HttpResponse(null, { status: 500 })))
    renderForm()
    await send()
    await screen.findByRole('alert')

    await userEvent.type(screen.getByLabelText('Confirmar senha'), 'x')
    await userEvent.click(screen.getByRole('button', { name: /redefinir senha/i }))
    expect(await screen.findByText(/não conferem/i)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('ResetPasswordForm — o token e as senhas', () => {
  it('o token vai só na chamada: nem na tela, nem num link, nem no localStorage', async () => {
    let sent: unknown
    server.use(
      http.patch(RESET, async ({ request }) => {
        sent = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderForm('token-secreto-123')
    await send()
    await screen.findByText('Você já pode entrar com a senha nova.')

    expect(sent).toEqual({ token: 'token-secreto-123', newPassword: 'minhasenha123' })
    expect(document.body.innerHTML).not.toContain('token-secreto-123')
    expect(JSON.stringify({ ...localStorage })).not.toContain('token-secreto-123')
    expect(screen.getByRole('link', { name: 'Ir para o login' })).toHaveAttribute('href', '/login')
  })

  it('os dois campos são de senha nova, sem olho', async () => {
    renderForm()
    for (const label of ['Nova senha', 'Confirmar senha']) {
      const field = await screen.findByLabelText(label)
      expect(field).toHaveAttribute('type', 'password')
      expect(field).toHaveAttribute('autocomplete', 'new-password')
    }
    expect(screen.queryByRole('button', { name: /mostrar senha/i })).toBeNull()
  })

  it('cada estado de resposta tem um ícone só, escondido de quem lê a tela', async () => {
    const invalid = renderForm('')
    await screen.findByText('Link inválido ou expirado')
    let icons = document.querySelectorAll('main svg')
    expect(icons).toHaveLength(1)
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    expect(icons[0]).toHaveClass('entry-state-icon-invalid')
    invalid.unmount()

    server.use(http.patch(RESET, () => new HttpResponse(null, { status: 204 })))
    renderForm()
    await send()
    await screen.findByText('Senha redefinida com sucesso')
    icons = document.querySelectorAll('main svg')
    expect(icons).toHaveLength(1)
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    expect(icons[0]).not.toHaveClass('entry-state-icon-invalid')
  })
})
