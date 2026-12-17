import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { breakableEmail } from './breakable-email'

describe('breakableEmail', () => {
  it('abre uma quebra depois do @ e de cada ponto, sem mudar o texto', () => {
    const email = 'pedro.lins@departamento-financeiro.example.com'
    const { container } = render(<p>{breakableEmail(email)}</p>)

    expect(screen.getByText(email)).toBeInTheDocument()
    expect(container.querySelector('p')?.textContent).toBe(email)
    expect(container.querySelectorAll('wbr')).toHaveLength(4)
    expect(container.querySelector('p')?.innerHTML).toBe(
      'pedro.<wbr>lins@<wbr>departamento-financeiro.<wbr>example.<wbr>com',
    )
  })

  it('um endereço sem ponto nem @ sai inteiro', () => {
    const { container } = render(<p>{breakableEmail('localhost')}</p>)
    expect(container.querySelectorAll('wbr')).toHaveLength(0)
  })
})
