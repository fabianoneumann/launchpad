import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}))
vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
    to,
  }: {
    children: ReactNode
    to: string
    className?: string
    activeProps?: unknown
  }) => (
    <a className={className} href={to}>
      {children}
    </a>
  ),
  Outlet: () => null,
}))
vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/features/auth/api/auth.api', () => ({
  logoutAdmin: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('@/lib/api/client', () => ({ api: {} }))

const { AppShell } = await import('./AppShell')

beforeEach(() => {
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false })
})

describe('AppShell', () => {
  it('sidebar móvel está fechada por padrão', () => {
    render(<AppShell />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('clique no botão de menu abre a sidebar móvel', async () => {
    render(<AppShell />)
    // o botão de menu é o único com classe lg:hidden
    const menuBtn = screen.getAllByRole('button').find((b) => b.classList.contains('lg:hidden'))!
    await userEvent.click(menuBtn)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('a gaveta abre com o foco no primeiro item do menu, e o Esc o devolve a "Abrir menu"', async () => {
    render(<AppShell />)
    const menuBtn = screen.getByRole('button', { name: 'Abrir menu' })
    menuBtn.focus()
    await userEvent.keyboard('{Enter}')

    const drawer = screen.getByRole('dialog')
    expect(within(drawer).getAllByRole('link')[0]).toHaveTextContent('Dashboard')
    await waitFor(() => expect(within(drawer).getAllByRole('link')[0]).toHaveFocus())

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(menuBtn).toHaveFocus()
  })

  it('o "X" da gaveta se chama "Fechar"', async () => {
    render(<AppShell />)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }),
    ).toBeInTheDocument()
  })
})
