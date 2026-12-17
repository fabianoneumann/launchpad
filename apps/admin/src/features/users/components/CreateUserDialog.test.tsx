import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { server } from '@/mocks/node'
import { CreateUserDialog } from './CreateUserDialog'

const API_BASE = 'http://localhost:3333'

const mockUser = {
  id: 'user-2',
  name: 'Bob Costa',
  email: 'bob@test.com',
  role: 'USER' as const,
  locale: 'pt-BR',
  validated_at: new Date().toISOString(),
  deleted_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
}

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>{children}</TooltipProvider>
    </QueryClientProvider>
  )
}

function renderDialog(onOpenChange = vi.fn()) {
  return render(<CreateUserDialog open onOpenChange={onOpenChange} />, {
    wrapper: createWrapper(),
  })
}

describe('CreateUserDialog', () => {
  it('submit chama POST /users com os dados corretos', async () => {
    let body: unknown
    server.use(
      http.post(`${API_BASE}/users`, async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ user: mockUser })
      }),
    )

    renderDialog()

    await userEvent.type(screen.getByLabelText('Nome'), 'Bob Costa')
    await userEvent.type(screen.getByLabelText('Email'), 'bob@test.com')

    await userEvent.click(screen.getByRole('button', { name: /criar/i }))

    await waitFor(() =>
      expect(body).toEqual({
        name: 'Bob Costa',
        email: 'bob@test.com',
        role: 'USER',
        locale: 'pt-BR',
      }),
    )
  })

  it('resposta 409 exibe erro inline no campo email', async () => {
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 409 })))

    renderDialog()

    await userEvent.type(screen.getByLabelText('Nome'), 'Bob Costa')
    await userEvent.type(screen.getByLabelText('Email'), 'bob@test.com')
    await userEvent.click(screen.getByRole('button', { name: /criar/i }))

    await waitFor(() => expect(screen.getByText('Este email já está em uso')).toBeInTheDocument())
  })

  it('campos obrigatórios e email inválido exibem erros de validação sem chamar a API', async () => {
    let postCalled = false
    server.use(
      http.post(`${API_BASE}/users`, () => {
        postCalled = true
        return HttpResponse.json({})
      }),
    )

    renderDialog()

    await userEvent.click(screen.getByRole('button', { name: /criar/i }))

    await waitFor(() => {
      expect(screen.getByText('Nome deve ter ao menos 2 caracteres')).toBeInTheDocument()
      expect(screen.getByText('Email inválido')).toBeInTheDocument()
    })
    expect(postCalled).toBe(false)
  })

  it('sucesso fecha o dialog', async () => {
    const onOpenChange = vi.fn()
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json({ user: mockUser })))

    renderDialog(onOpenChange)

    await userEvent.type(screen.getByLabelText('Nome'), 'Bob Costa')
    await userEvent.type(screen.getByLabelText('Email'), 'bob@test.com')
    await userEvent.click(screen.getByRole('button', { name: /criar/i }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})

describe('CreateUserDialog — o "X"', () => {
  it('o "X" do diálogo se chama "Fechar"', () => {
    renderDialog()
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  })
})

describe('CreateUserDialog — os erros de envio', () => {
  const FORBIDDEN = 'Você não tem permissão para criar usuários.'
  const FAILED = 'Não foi possível criar o usuário.'

  async function fillAndSubmit() {
    await userEvent.type(screen.getByLabelText('Nome'), 'Bob Costa')
    await userEvent.type(screen.getByLabelText('Email'), 'bob@test.com')
    await userEvent.click(screen.getByRole('button', { name: /^criar$/i }))
  }

  it('403 mostra a frase de permissão, com role="alert", e o diálogo segue aberto e preenchido', async () => {
    const onOpenChange = vi.fn()
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 403 })))
    renderDialog(onOpenChange)

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent(FORBIDDEN)
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Nome')).toHaveValue('Bob Costa')
    expect(screen.getByLabelText('Email')).toHaveValue('bob@test.com')
  })

  it('500 mostra a frase de falha', async () => {
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 500 })))
    renderDialog()

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED)
    expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument()
  })

  it('falha de rede mostra a frase de falha', async () => {
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.error()))
    renderDialog()

    await fillAndSubmit()

    expect(await screen.findByRole('alert')).toHaveTextContent(FAILED)
  })

  it('409 segue sob o campo e não mostra a frase geral', async () => {
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 409 })))
    renderDialog()

    await fillAndSubmit()

    expect(await screen.findByText('Este email já está em uso')).toBeInTheDocument()
    expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument()
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
  })

  it('a frase some ao enviar de novo, antes da resposta', async () => {
    let release = () => {}
    let calls = 0
    server.use(
      http.post(`${API_BASE}/users`, async () => {
        calls += 1
        if (calls === 1) return HttpResponse.json(null, { status: 500 })
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return HttpResponse.json({ user: mockUser })
      }),
    )
    renderDialog()
    await fillAndSubmit()
    await screen.findByText(FAILED)

    await userEvent.click(screen.getByRole('button', { name: /^criar$/i }))

    await waitFor(() => expect(calls).toBe(2))
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
    release()
  })

  it('fechado antes da resposta, a falha que chega depois não fica para a próxima abertura', async () => {
    let release = () => {}
    server.use(
      http.post(`${API_BASE}/users`, async () => {
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return HttpResponse.json(null, { status: 500 })
      }),
    )
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            abrir
          </button>
          <CreateUserDialog open={open} onOpenChange={setOpen} />
        </>
      )
    }
    render(<Harness />, { wrapper: createWrapper() })
    await fillAndSubmit()
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    release()
    await new Promise((resolve) => setTimeout(resolve, 100))
    await userEvent.click(screen.getByRole('button', { name: 'abrir' }))

    await screen.findByRole('dialog')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
  })

  it('a frase some ao fechar o diálogo', async () => {
    server.use(http.post(`${API_BASE}/users`, () => HttpResponse.json(null, { status: 403 })))
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            reabrir
          </button>
          <CreateUserDialog open={open} onOpenChange={setOpen} />
        </>
      )
    }
    render(<Harness />, { wrapper: createWrapper() })
    await fillAndSubmit()
    await screen.findByText(FORBIDDEN)

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await userEvent.click(screen.getByRole('button', { name: 'reabrir' }))

    await screen.findByRole('dialog')
    expect(screen.queryByText(FORBIDDEN)).not.toBeInTheDocument()
  })
})
