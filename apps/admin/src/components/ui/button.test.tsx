import { render, screen } from '@testing-library/react'
import { Button } from './button'

test('renders button with label', () => {
  render(<Button>Click me</Button>)
  expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument()
})

test('outline-danger: the field outline with the letter in danger, and the rest as outline', () => {
  render(
    <>
      <Button variant="outline-danger">Excluir</Button>
      <Button variant="outline">Editar</Button>
    </>,
  )
  const danger = screen.getByRole('button', { name: 'Excluir' })
  const outline = screen.getByRole('button', { name: 'Editar' })

  expect(danger).toHaveAttribute('data-variant', 'outline-danger')
  expect(danger).toHaveClass('text-destructive')
  expect(danger).not.toHaveClass('bg-destructive')
  // what it shares with `outline`: the outline, the ground, under the pointer
  for (const shared of ['border-input', 'bg-transparent', 'hover:bg-foreground/8']) {
    expect(outline).toHaveClass(shared)
    expect(danger).toHaveClass(shared)
  }
})

// Decision 13 of issue #98: disabled, the two keep the outline of a field, which measures
// 3:1 or more against the sheet (the rule did not).
test('outline e outline-danger desabilitados seguem com o contorno de campo', () => {
  render(
    <>
      <Button variant="outline-danger" disabled>
        Excluir
      </Button>
      <Button variant="outline" disabled>
        Alterar Perfil
      </Button>
    </>,
  )
  for (const name of ['Excluir', 'Alterar Perfil']) {
    const button = screen.getByRole('button', { name })
    expect(button).toHaveClass('border-input')
    expect(button.className).not.toMatch(/disabled:border-border/)
  }
})
