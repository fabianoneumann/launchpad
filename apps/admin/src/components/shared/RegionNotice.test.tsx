import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RegionNotice } from './RegionNotice'

describe('RegionNotice', () => {
  it('a frase em texto comum é um status, sem ícone e sem ação', () => {
    const { container } = render(<RegionNotice text="Este usuário não está disponível." />)

    const phrase = screen.getByRole('status')
    expect(phrase).toHaveTextContent('Este usuário não está disponível.')
    expect(phrase).not.toHaveClass('text-destructive')
    expect(phrase).not.toHaveClass('text-muted-foreground')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('a frase em perigo é um alert, na cor de perigo', () => {
    render(<RegionNotice text="Não foi possível carregar os dados." tone="danger" />)

    const phrase = screen.getByRole('alert')
    expect(phrase).toHaveTextContent('Não foi possível carregar os dados.')
    expect(phrase).toHaveClass('text-destructive')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('a frase apagada é um status; quem usa pode dizer outro papel', () => {
    const { rerender } = render(<RegionNotice text="Falhou." tone="muted" />)
    expect(screen.getByRole('status')).toHaveClass('text-muted-foreground')

    rerender(<RegionNotice text="Falhou." tone="danger" role="status" />)
    expect(screen.getByRole('status')).toHaveClass('text-destructive')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('a ação vem depois da frase, fora do elemento que tem o papel', () => {
    render(
      <RegionNotice
        text="Não foi possível carregar os dados."
        tone="danger"
        action={<button type="button">Tentar de novo</button>}
      />,
    )

    const button = screen.getByRole('button', { name: 'Tentar de novo' })
    const phrase = screen.getByRole('alert')
    expect(phrase).not.toContainElement(button)
    expect(phrase.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('a segunda frase é outro elemento, em texto apagado', () => {
    render(<RegionNotice text="Nenhum usuário encontrado" secondary="Tente ajustar os filtros." />)

    const hint = screen.getByText('Tente ajustar os filtros.')
    expect(hint).toHaveClass('text-muted-foreground')
    expect(screen.getByRole('status')).not.toContainElement(hint)
  })
})
