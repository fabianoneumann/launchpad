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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { Route } from '@/app/routes/_layout/users/$id'
import { toast } from 'sonner'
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

async function opened() {
  renderPage()
  await screen.findByRole('button', { name: 'Editar' })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(Route.useParams).mockReturnValue({ id: 'user-1' })
  server.use(http.get(`${API_BASE}/users/user-1`, () => HttpResponse.json({ user: alice })))
})

// Decision 4 of issue #98: a submission that fails is a sentence next to the button, said
// by the one component of the panel; the toast is only for what worked.
describe('A ficha do usuário: o erro de envio é uma frase junto do botão', () => {
  it('a edição que falha diz "Erro ao atualizar usuário" entre os campos e os botões, sem aviso flutuante', async () => {
    server.use(
      http.patch(`${API_BASE}/users/user-1`, () => HttpResponse.json(null, { status: 500 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    const sentence = await screen.findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao atualizar usuário')
    const form = sentence.closest('form')!
    const email = within(form).getByLabelText('Email')
    const save = within(form).getByRole('button', { name: 'Salvar' })
    expect(email.compareDocumentPosition(sentence) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(sentence.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('no 409 da edição, só a mensagem sob o campo: nenhuma frase de envio e nenhum aviso flutuante', async () => {
    server.use(
      http.patch(`${API_BASE}/users/user-1`, () => HttpResponse.json(null, { status: 409 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Este email já está em uso')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('a frase sai ao reenviar, antes da resposta', async () => {
    let calls = 0
    server.use(
      http.patch(`${API_BASE}/users/user-1`, async () => {
        calls += 1
        if (calls === 1) return HttpResponse.json(null, { status: 500 })
        await new Promise((resolve) => setTimeout(resolve, 300))
        return HttpResponse.json({ user: alice })
      }),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('"Alterar Perfil" que falha diz "Erro ao alterar perfil" dentro do diálogo, que fica aberto', async () => {
    server.use(
      http.patch(`${API_BASE}/users/user-1/role`, () => HttpResponse.json(null, { status: 500 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))

    const sentence = await within(dialog).findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao alterar perfil')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('a exclusão que falha diz "Erro ao excluir usuário" dentro do diálogo de confirmação, que fica aberto', async () => {
    server.use(
      http.delete(`${API_BASE}/users/user-1`, () => HttpResponse.json(null, { status: 500 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))

    const sentence = await within(dialog).findByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao excluir usuário')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Excluir' })).not.toBeDisabled(),
    )
  })

  // Review of issue #98 (C1): with the request running, the two dialogs cannot be left.
  it('com o pedido em curso, "Alterar Perfil" não fecha pelo Esc nem pelo "Cancelar"', async () => {
    let answer: () => void = () => {}
    server.use(
      http.patch(
        `${API_BASE}/users/user-1/role`,
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json(null, { status: 500 }))
          }),
      ),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled(),
    )
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    answer()
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'Erro ao alterar perfil',
    )
  })

  it('com a exclusão em curso, a confirmação da ficha não fecha pelo Esc', async () => {
    let answer: () => void = () => {}
    server.use(
      http.delete(
        `${API_BASE}/users/user-1`,
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json(null, { status: 500 }))
          }),
      ),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    const dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled(),
    )
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    answer()
    expect(await within(screen.getByRole('alertdialog')).findByRole('alert')).toHaveTextContent(
      'Erro ao excluir usuário',
    )
  })

  it('com o pedido em curso, o "X" de "Alterar Perfil" fica desligado, como o "Cancelar"', async () => {
    let answer: () => void = () => {}
    server.use(
      http.patch(
        `${API_BASE}/users/user-1/role`,
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json(null, { status: 500 }))
          }),
      ),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Fechar' })).not.toBeDisabled()
    fireEvent.click(within(dialog).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Fechar' })).toBeDisabled(),
    )
    answer()
    await within(dialog).findByRole('alert')
    expect(within(dialog).getByRole('button', { name: 'Fechar' })).not.toBeDisabled()
  })

  // The sentence of a failure is cleared when the dialog opens, and only then: it stays
  // while the dialog fades out, and never comes back in the next opening.
  it('"Alterar Perfil" que falhou abre de novo sem a frase', async () => {
    server.use(
      http.patch(`${API_BASE}/users/user-1/role`, () => HttpResponse.json(null, { status: 500 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))
    let dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('combobox'))
    fireEvent.click(await screen.findByRole('option', { name: 'Admin' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    await within(dialog).findByRole('alert')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await userEvent.click(screen.getByRole('button', { name: 'Alterar Perfil' }))
    dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByRole('alert')).toBeNull()
  })

  it('a exclusão que falhou abre de novo sem a frase', async () => {
    server.use(
      http.delete(`${API_BASE}/users/user-1`, () => HttpResponse.json(null, { status: 500 })),
    )
    await opened()
    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    let dialog = screen.getByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Excluir' }))
    await within(dialog).findByRole('alert')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

    await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
    dialog = screen.getByRole('alertdialog')
    expect(within(dialog).queryByRole('alert')).toBeNull()
  })
})
