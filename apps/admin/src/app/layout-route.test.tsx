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
import { Route } from './routes/_layout'

const API_BASE = 'http://localhost:3333'

const SESSION = {
  token: 'token-de-teste',
  user: { id: 'user-1', name: 'Alice Silva', email: 'alice@test.com', role: 'ADMIN' },
}

// The route of the app with its own options, and a frame that is only a word: what is
// under test is the wait of the route, not the menu and the top bar.
function renderLayout() {
  const { beforeLoad, pendingComponent, pendingMs, pendingMinMs } = Route.options
  const layout = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    beforeLoad,
    pendingComponent,
    pendingMs,
    pendingMinMs,
    component: () => <p>moldura</p>,
  })
  return renderWithRouter({ routes: [layout] })
}

function sessionAnswersAfter(ms: number) {
  server.use(
    http.patch(`${API_BASE}/auth/token/refresh`, async () => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      return HttpResponse.json(SESSION)
    }),
  )
}

const block = () => document.querySelector('.session-opening [data-slot="skeleton"]')

beforeEach(() => {
  useAuthStore.getState().clearSession()
})

describe('a rota da moldura enquanto a sessão se renova', () => {
  // issue #98, decision 5: the wait shows only when the answer is late, and stays the minimum time
  it('a rota desenha o bloco só depois do atraso, e o segura o tempo mínimo', () => {
    expect(Route.options.pendingMs).toBe(WAIT_DELAY_MS)
    expect(Route.options.pendingMinMs).toBe(WAIT_MIN_MS)
  })

  it('com a sessão lenta: o bloco de espera aparece sozinho e sai com a resposta, passado o tempo mínimo', async () => {
    // with the router's default wait (1000 ms) the block would not show in this time
    sessionAnswersAfter(WAIT_DELAY_MS + 200)
    renderLayout()

    await waitFor(() => expect(block()).not.toBeNull(), { timeout: 2000 })
    const drawnAt = performance.now()
    // never together with the frame
    expect(screen.queryByText('moldura')).toBeNull()

    await screen.findByText('moldura', undefined, { timeout: 2000 })
    expect(block()).toBeNull()
    // the answer came 200 ms after the block; the block stayed its minimum time
    expect(performance.now() - drawnAt).toBeGreaterThanOrEqual(WAIT_MIN_MS - 50)
  })

  it('com a sessão rápida: a moldura entra sem o bloco ter aparecido', async () => {
    // with the router's default minimum (500 ms) the block would show at 400 ms
    sessionAnswersAfter(50)
    let seen = false
    const observer = new MutationObserver(() => {
      if (block()) seen = true
    })
    observer.observe(document.body, { childList: true, subtree: true })

    renderLayout()
    await screen.findByText('moldura')
    observer.disconnect()

    expect(seen).toBe(false)
  })
})
