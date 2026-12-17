import { useState } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmDialog } from './ConfirmDialog'

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  title: 'Confirmar ação',
  description: 'Tem certeza que deseja continuar?',
  onConfirm: vi.fn(),
}

describe('ConfirmDialog', () => {
  it('renderiza título e descrição', () => {
    render(<ConfirmDialog {...defaultProps} />)

    expect(screen.getByText('Confirmar ação')).toBeInTheDocument()
    expect(screen.getByText('Tem certeza que deseja continuar?')).toBeInTheDocument()
  })

  it('chama onConfirm ao clicar no botão de confirmação', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog {...defaultProps} onConfirm={onConfirm} />)

    await userEvent.click(screen.getByRole('button', { name: /confirmar/i }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('não chama onConfirm ao cancelar', async () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(<ConfirmDialog {...defaultProps} onConfirm={onConfirm} onOpenChange={onOpenChange} />)

    await userEvent.click(screen.getByRole('button', { name: /cancelar/i }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('destrutivo: o botão de confirmar pede a variante de perigo, sem classe de cor solta', () => {
    render(<ConfirmDialog {...defaultProps} variant="destructive" confirmLabel="Excluir" />)

    const confirm = screen.getByRole('button', { name: 'Excluir' })
    expect(confirm).toHaveAttribute('data-variant', 'destructive')
    // the colour comes from the variant of the button (ui/button.tsx): the full danger
    // background with the letter of its token, and nothing of the main button
    expect(confirm.className).toMatch(/(^|\s)bg-destructive(\s|$)/)
    expect(confirm.className).toMatch(/(^|\s)text-on-danger(\s|$)/)
    expect(confirm.className).not.toMatch(/bg-primary|text-destructive-foreground/)
    expect(screen.getByRole('button', { name: /cancelar/i })).toHaveAttribute(
      'data-variant',
      'outline',
    )
  })

  it('sem variante: o botão de confirmar é o principal', () => {
    render(<ConfirmDialog {...defaultProps} />)

    expect(screen.getByRole('button', { name: /confirmar/i })).toHaveAttribute(
      'data-variant',
      'default',
    )
  })

  // The dialog is opened by state, with no trigger of its own: it remembers who opened it.
  // It never closes by itself on a confirmation: the screen closes it when the action is
  // done (issue #98), as `confirmCloses` does here.
  function Opened({
    confirmCloses = true,
    error = null,
    isPending = false,
  }: {
    confirmCloses?: boolean
    error?: string | null
    isPending?: boolean
  }) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Abrir
        </button>
        <ConfirmDialog
          {...defaultProps}
          open={open}
          onOpenChange={setOpen}
          onConfirm={() => {
            if (confirmCloses) setOpen(false)
          }}
          error={error}
          isPending={isPending}
        />
      </>
    )
  }

  it('o Esc e o "Cancelar" devolvem o foco a quem abriu', async () => {
    const user = userEvent.setup()
    render(<Opened />)
    const opener = screen.getByRole('button', { name: 'Abrir' })

    await user.click(opener)
    await screen.findByRole('alertdialog')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(opener).toHaveFocus()

    await user.click(opener)
    await user.click(await screen.findByRole('button', { name: /cancelar/i }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(opener).toHaveFocus()
  })

  it('depois de confirmar, o foco não é puxado de volta: a tela decide', async () => {
    const user = userEvent.setup()
    render(<Opened />)
    const opener = screen.getByRole('button', { name: 'Abrir' })

    await user.click(opener)
    await user.click(await screen.findByRole('button', { name: /confirmar/i }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(opener).not.toHaveFocus()
  })

  it('confirmar não fecha o diálogo sozinho: quem fecha é a tela', async () => {
    const user = userEvent.setup()
    render(<Opened confirmCloses={false} />)

    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.click(await screen.findByRole('button', { name: /confirmar/i }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('a frase de uma confirmação que falhou fica dentro do diálogo, entre a descrição e os botões', async () => {
    const user = userEvent.setup()
    render(<Opened confirmCloses={false} error="Erro ao excluir usuário" />)

    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    const dialog = await screen.findByRole('alertdialog')
    const sentence = within(dialog).getByRole('alert')
    expect(sentence).toHaveTextContent('Erro ao excluir usuário')
    const description = within(dialog).getByText('Tem certeza que deseja continuar?')
    const confirm = within(dialog).getByRole('button', { name: /confirmar/i })
    expect(
      description.compareDocumentPosition(sentence) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      sentence.compareDocumentPosition(confirm) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('a confirmação que falha deixa o diálogo aberto: o "Cancelar" de depois devolve o foco', async () => {
    const user = userEvent.setup()
    render(<Opened confirmCloses={false} />)
    const opener = screen.getByRole('button', { name: 'Abrir' })

    await user.click(opener)
    await user.click(await screen.findByRole('button', { name: /confirmar/i }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /cancelar/i }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(opener).toHaveFocus()
  })

  // Review of issue #98 (C1): with the action running, the dialog cannot be left, or the
  // failure would be said to a dialog already closed.
  it('com a ação em curso, o Esc e o "Cancelar" não fecham o diálogo', async () => {
    const user = userEvent.setup()
    render(<Opened isPending />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })
})
