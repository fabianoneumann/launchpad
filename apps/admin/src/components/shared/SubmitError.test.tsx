import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SubmitError } from './SubmitError'

describe('SubmitError', () => {
  it('é um alerta com a frase, em perigo, no corpo 16/22', () => {
    render(<SubmitError>Não foi possível criar o usuário.</SubmitError>)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Não foi possível criar o usuário.')
    expect(alert).toHaveClass('text-destructive', 'text-sm')
  })
})
