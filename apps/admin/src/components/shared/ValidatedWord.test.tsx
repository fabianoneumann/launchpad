import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ValidatedWord } from './ValidatedWord'

describe('ValidatedWord', () => {
  it('diz "Sim" como texto, sem ícone e sem cor própria', () => {
    const { container } = render(<ValidatedWord validated />)
    expect(screen.getByText('Sim')).toBeInTheDocument()
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.getByText('Sim')).not.toHaveClass('text-warning')
  })

  it('diz "Não" como texto, em aviso', () => {
    const { container } = render(<ValidatedWord validated={false} />)
    expect(screen.getByText('Não')).toHaveClass('text-warning')
    expect(container.querySelector('svg')).toBeNull()
  })

  it('na linha apagada, o "Não" perde a cor de aviso', () => {
    render(<ValidatedWord validated={false} muted />)
    expect(screen.getByText('Não')).not.toHaveClass('text-warning')
  })
})
