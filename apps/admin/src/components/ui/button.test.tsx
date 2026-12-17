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
  // what it shares with `outline`: the outline, the ground, under the pointer, disabled
  for (const shared of [
    'border-input',
    'bg-transparent',
    'hover:bg-foreground/8',
    'disabled:border-border',
    'aria-disabled:border-border',
  ]) {
    expect(outline).toHaveClass(shared)
    expect(danger).toHaveClass(shared)
  }
})
