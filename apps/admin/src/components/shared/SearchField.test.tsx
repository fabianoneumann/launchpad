import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SearchField } from './SearchField'

describe('SearchField', () => {
  it('é uma caixa de texto com o nome dado, e a lupa é decoração', () => {
    const { container } = render(<SearchField aria-label="Busca" placeholder="Buscar..." />)

    const input = screen.getByRole('textbox', { name: 'Busca' })
    expect(input).toHaveAttribute('placeholder', 'Buscar...')
    // the 32 px size of the base input
    expect(input).toHaveClass('h-8')

    const icon = container.querySelector('svg')!
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveClass('pointer-events-none')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('repassa os eventos e o valor ao campo', async () => {
    const onKeyDown = vi.fn()
    render(<SearchField aria-label="Busca" defaultValue="ali" onKeyDown={onKeyDown} />)

    const input = screen.getByRole('textbox', { name: 'Busca' })
    expect(input).toHaveValue('ali')
    await userEvent.type(input, '{Enter}')
    expect(onKeyDown).toHaveBeenCalled()
  })
})
