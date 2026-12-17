import { describe, it, expect, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { WAIT_DELAY_MS, WAIT_MIN_MS } from '@/lib/wait-timing'
// The router first, as in the app: the route file reaches it through the API client, and
// loading the route alone would close that circle in the wrong order.
import '@/app/router'
import { Route } from './routes/login'

const REFRESH = 'http://localhost:3333/auth/token/refresh'

const SESSION = {
  token: 'token-de-teste',
  user: { id: 'user-1', name: 'Alice Silva', email: 'alice@test.com', role: 'ADMIN' },
}

// The route of the app with its own options and its own component: what is under test is
// the wait of the route and what comes after it.
function renderLogin() {
  const { validateSearch, beforeLoad, pendingComponent, pendingMs, pendingMinMs, component } =
    Route.options
  const login = createRoute({
    getParentRoute: () => rootRoute,
    path: 'login',
    validateSearch,
    beforeLoad,
    pendingComponent,
    pendingMs,
    pendingMinMs,
    component,
  })
  const dashboard = createRoute({
    getParentRoute: () => rootRoute,
    path: 'dashboard',
    component: () => <p>painel</p>,
  })
  return renderWithRouter({ initialPath: '/login', routes: [login, dashboard] })
}

function renewalAnswersAfter(ms: number, answer: () => Response) {
  server.use(
    http.patch(REFRESH, async () => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      return answer()
    }),
  )
}

const refused = () => HttpResponse.json({ message: 'Unauthorized.' }, { status: 401 })
const block = () => document.querySelector('.session-opening [data-slot="skeleton"]')

/** Says whether the block of the wait was ever on the screen until `stop` is called. */
function watchBlock() {
  let seen = false
  const observer = new MutationObserver(() => {
    if (block()) seen = true
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => {
    observer.disconnect()
    return seen
  }
}

beforeEach(() => {
  useAuthStore.getState().clearSession()
})

describe('a rota do login enquanto a sessão se renova', () => {
  // issue #98, decision 5
  it('a rota espera pelo bloco da moldura, com o atraso e o tempo mínimo da espera', () => {
    expect(Route.options.pendingComponent).toBeDefined()
    expect(Route.options.pendingMs).toBe(WAIT_DELAY_MS)
    expect(Route.options.pendingMinMs).toBe(WAIT_MIN_MS)
  })

  it('com a renovação lenta e recusada: o bloco de espera aparece, e depois o formulário do login', async () => {
    // a wide margin after the delay of the block, for a loaded machine
    renewalAnswersAfter(WAIT_DELAY_MS + 1500, refused)
    renderLogin()

    await waitFor(() => expect(block()).not.toBeNull(), { timeout: 1700 })
    // never together with the form
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()

    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 2000 })).toHaveTextContent(
      'Entrar no painel',
    )
    expect(block()).toBeNull()
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
  })

  it('com a renovação rápida e recusada: o formulário entra sem o bloco ter aparecido', async () => {
    renewalAnswersAfter(20, refused)
    const stop = watchBlock()

    renderLogin()
    await screen.findByRole('heading', { level: 1 })

    expect(stop()).toBe(false)
    expect(screen.getByRole('button', { name: /entrar/i })).toBeInTheDocument()
  })

  it('com a renovação aceita: vai ao painel, e o formulário não aparece', async () => {
    renewalAnswersAfter(20, () => HttpResponse.json(SESSION))
    const stop = watchBlock()

    renderLogin()
    await screen.findByText('painel')

    expect(stop()).toBe(false)
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
  })
})
