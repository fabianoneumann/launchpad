import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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
    // a colour class passed beside the variant loses to the one of the default variant
    expect(confirm.className).not.toMatch(/bg-primary|text-destructive-foreground/)
    expect(confirm.className).not.toMatch(/(^|\s)bg-destructive(\s|$)/)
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
})
