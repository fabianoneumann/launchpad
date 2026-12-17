import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { createRoute } from '@tanstack/react-router'
import { renderWithRouter, rootRoute } from '@/tests/router-test-utils'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/features/auth/api/auth.api', () => ({
  logoutAdmin: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/lib/api/client', () => ({ api: {} }))

const { Sidebar } = await import('./Sidebar')

function renderAt(path: string) {
  const page = () => <Sidebar mobileOpen={false} onClose={() => {}} />
  const routes = ['dashboard', 'users', 'users/$id', 'profile'].map((p) =>
    createRoute({ getParentRoute: () => rootRoute, path: p, component: page }),
  )
  return renderWithRouter({ initialPath: path, routes })
}

describe('Sidebar — o item atual', () => {
  it('o item da página mostrada leva aria-current="page", e só ele', async () => {
    renderAt('/users')

    const users = await screen.findByRole('link', { name: 'Usuários' })
    expect(users).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Meu Perfil' })).not.toHaveAttribute('aria-current')
  })

  it('na ficha de um usuário, o item atual segue sendo "Usuários"', async () => {
    renderAt('/users/user-1')

    expect(await screen.findByRole('link', { name: 'Usuários' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})
