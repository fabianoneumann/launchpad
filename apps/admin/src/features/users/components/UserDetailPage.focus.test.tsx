import { describe, it, expect, vi, beforeEach } from 'vitest'
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createRoute } from '@tanstack/react-router'
import { server } from '@/mocks/node'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/app/routes/_layout/users/$id', () => ({
  Route: { useParams: vi.fn() },
}))

import { Route } from '@/app/routes/_layout/users/$id'
const { UserDetailPage } = await import('./UserDetailPage')

const API_BASE = 'http://localhost:3333'

configure({ asyncUtilTimeout: 5000 })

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
  return renderWithRouter({ initialPath: '/users/user-1', routes: [userDetailRoute, usersRoute] })
}

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  vi.mocked(Route.useParams).mockReturnValue({ id: 'user-1' })
  server.use(
    http.get(`${API_BASE}/users/user-1`, () => HttpResponse.json({ user: alice })),
    http.patch(`${API_BASE}/users/user-1/role`, () =>
      HttpResponse.json({ user: { ...alice, role: 'ADMIN' } }),
    ),
    http.patch(`${API_BASE}/users/user-1`, () => HttpResponse.json({ user: alice })),
  )
})

// Decision 8 of issue #98: the focus of the keyboard is not lost any more.
describe('o foco ao fechar "Alterar Perfil"', () => {
  it.each(['Cancelar', 'Esc', 'Confirmar'])('por %s, volta a "Alterar Perfil"', async (way) => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('alice@test.com')

    button('Alterar Perfil').focus()
    await user.keyboard('{Enter}')
    const dialog = await screen.findByRole('dialog')
    if (way === 'Esc') {
      await user.keyboard('{Escape}')
    } else if (way === 'Cancelar') {
      await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    } else {
      fireEvent.click(within(dialog).getByRole('combobox'))
      fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
      await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    }

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(button('Alterar Perfil')).toHaveFocus())
  })
})

describe('o foco na edição da ficha', () => {
  it('"Editar" leva o foco ao primeiro campo, o Nome', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('alice@test.com')

    await user.click(button('Editar'))

    await waitFor(() => expect(screen.getByLabelText('Nome')).toHaveFocus())
  })

  it('"Cancelar" devolve o foco a "Editar"', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('alice@test.com')
    await user.click(button('Editar'))

    await user.click(button('Cancelar'))

    await waitFor(() => expect(button('Editar')).toHaveFocus())
  })

  it('o salvar que dá certo devolve o foco a "Editar"', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('alice@test.com')
    await user.click(button('Editar'))

    await user.click(button('Salvar'))

    await waitFor(() => expect(button('Editar')).toHaveFocus())
  })
})
