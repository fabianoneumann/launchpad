import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))

const { ForgotPasswordForm } = await import('./ForgotPasswordForm')

function renderForm() {
  return renderWithRouter({
    initialPath: '/forgot-password',
    routes: [
      createRoute({
        getParentRoute: () => rootRoute,
        path: 'forgot-password',
        component: ForgotPasswordForm,
      }),
      createRoute({ getParentRoute: () => rootRoute, path: 'login', component: () => null }),
    ],
  })
}

const FORGOT = 'http://localhost:3333/auth/password/forgot'
const SENTENCE = 'Não foi possível enviar as instruções.'

async function send(email: string) {
  renderForm()
  await userEvent.type(await screen.findByLabelText('E-mail'), email)
  await userEvent.click(screen.getByRole('button', { name: /enviar instruções/i }))
}

describe('ForgotPasswordForm — o título', () => {
  it('"Recuperar senha" é o h1 da tela, e o único', async () => {
    renderForm()
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Recuperar senha')
    expect(screen.getAllByRole('heading')).toHaveLength(1)
  })
})

describe('ForgotPasswordForm — a falha do envio', () => {
  it.each([
    ['500', () => HttpResponse.json({ message: 'erro interno' }, { status: 500 })],
    ['429', () => HttpResponse.json({ message: 'Rate limit exceeded' }, { status: 429 })],
    ['falha de rede', () => HttpResponse.error()],
  ])(
    'com %s: a frase como alerta, e o formulário de pé com o e-mail digitado',
    async (_n, answer) => {
      server.use(http.post(FORGOT, answer))
      await send('admin@test.com')

      expect((await screen.findByRole('alert')).textContent).toBe(SENTENCE)
      expect(screen.getByLabelText('E-mail')).toHaveValue('admin@test.com')
      expect(screen.queryByText(/receberá as instruções/i)).toBeNull()
    },
  )

  it('a frase some ao reenviar, antes da resposta, e o envio que passa leva ao estado enviado', async () => {
    let calls = 0
    server.use(
      http.post(FORGOT, async () => {
        calls += 1
        if (calls === 1) return HttpResponse.json({ message: 'erro' }, { status: 500 })
        await delay(300)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    await send('admin@test.com')
    await screen.findByRole('alert')

    await userEvent.click(screen.getByRole('button', { name: /enviar instruções/i }))
    // the form is still on the screen, being sent: the sentence is already gone
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /enviar instruções/i })).toBeDisabled(),
    )
    expect(screen.queryByRole('alert')).toBeNull()

    await screen.findByText(/receberá as instruções/i)
  })

  it('a frase some também quando a validação barra o reenvio', async () => {
    server.use(http.post(FORGOT, () => HttpResponse.json({ message: 'erro' }, { status: 500 })))
    await send('admin@test.com')
    await screen.findByRole('alert')

    await userEvent.clear(screen.getByLabelText('E-mail'))
    await userEvent.click(screen.getByRole('button', { name: /enviar instruções/i }))
    expect(await screen.findByText('E-mail inválido')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('ForgotPasswordForm — o estado enviado', () => {
  it('não escreve o e-mail digitado, e é o mesmo para dois e-mails diferentes', async () => {
    server.use(http.post(FORGOT, () => new HttpResponse(null, { status: 204 })))

    await send('existe@test.com')
    await screen.findByText(/receberá as instruções/i)
    const first = document.body.innerHTML
    expect(document.body.textContent).not.toContain('existe@test.com')
    expect(screen.getByRole('link', { name: 'Voltar ao login' })).toHaveAttribute('href', '/login')
    cleanup()

    await send('nao-existe@outro.com')
    await screen.findByText(/receberá as instruções/i)
    expect(document.body.textContent).not.toContain('nao-existe@outro.com')
    // the ids React gives to the fields are gone with the form: what is left is the same
    expect(document.body.innerHTML).toBe(first)
  })

  it('diz o estado na descrição, com o ícone escondido de quem lê a tela', async () => {
    server.use(http.post(FORGOT, () => new HttpResponse(null, { status: 204 })))
    await send('admin@test.com')

    await waitFor(() => expect(screen.getByText('Instruções enviadas com sucesso')).toBeVisible())
    const icons = document.querySelectorAll('main svg')
    expect(icons).toHaveLength(1)
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
  })
})
