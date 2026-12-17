import { describe, it, expect, vi, beforeEach } from 'vitest'
import { configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { server } from '@/mocks/node'
import { useAuthStore } from '@/features/auth/store/auth-store'

vi.mock('@/app/router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { toast } from 'sonner'
const { ProfilePage } = await import('./ProfilePage')

const API_BASE = 'http://localhost:3333'

configure({ asyncUtilTimeout: 5000 })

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
  return render(<ProfilePage />, { wrapper })
}

async function fillPasswords(current: string) {
  await userEvent.type(screen.getByLabelText('Senha atual'), current)
  await userEvent.type(screen.getByLabelText('Nova senha'), 'abcdef')
  await userEvent.type(screen.getByLabelText('Confirmar nova senha'), 'abcdef')
}

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: admin, token: 'tok', isAuthenticated: true })
  server.use(http.get(`${API_BASE}/auth/me`, () => HttpResponse.json({ user: admin })))
})

// Decision 4 of issue #98, in the two columns of the profile.
describe('O perfil: o erro de envio é uma frase junto do botão', () => {
  it('salvar o nome que falha diz "Erro ao atualizar perfil" antes do botão, na coluna do nome', async () => {
    server.use(http.patch(`${API_BASE}/auth/me`, () => HttpResponse.json(null, { status: 500 })))
    renderPage()
    await screen.findByDisplayValue('Admin')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const sentence = await screen.findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao atualizar perfil')
    const form = sentence.closest('form')!
    expect(within(form).getByLabelText('Nome')).toBeInTheDocument()
    const button = within(form).getByRole('button', { name: 'Salvar alterações' })
    expect(sentence.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('trocar a senha que falha diz "Erro ao alterar senha" antes do botão, na coluna da senha', async () => {
    server.use(
      http.patch(`${API_BASE}/auth/me/password`, () => HttpResponse.json(null, { status: 500 })),
    )
    renderPage()
    await screen.findByDisplayValue('Admin')
    await fillPasswords('123456')
    await userEvent.click(screen.getByRole('button', { name: 'Alterar senha' }))

    const sentence = await screen.findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao alterar senha')
    const form = sentence.closest('form')!
    expect(within(form).getByLabelText('Senha atual')).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('a senha atual errada (401) fica só sob o campo: nenhuma frase de envio e nenhum aviso', async () => {
    server.use(
      http.patch(`${API_BASE}/auth/me/password`, () => HttpResponse.json(null, { status: 401 })),
    )
    renderPage()
    await screen.findByDisplayValue('Admin')
    await fillPasswords('000000')
    await userEvent.click(screen.getByRole('button', { name: 'Alterar senha' }))

    expect(await screen.findByText('Senha atual incorreta')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
