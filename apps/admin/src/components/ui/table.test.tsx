import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Table, TableBody, TableCell, TableRow } from './table'

const BAR = '[&>:first-child]:[box-shadow:inset_4px_0_0_var(--ring)]'

function row(props: Partial<React.ComponentProps<typeof TableRow>>) {
  render(
    <Table>
      <TableBody>
        <TableRow {...props}>
          <TableCell>Alice</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  )
  return screen.getByRole('row')
}

// The open row and the tone of a row are the table's: no screen paints them from outside.
describe('TableRow: a linha aberta', () => {
  it('leva o fundo da linha aberta, a cor do texto e a barra na primeira célula', () => {
    const tr = row({ open: true })
    expect(tr).toHaveClass('bg-row-open', 'text-foreground', BAR)
  })

  it('vence o tom apagado: a linha aberta de um registro excluído fica na cor do texto', () => {
    const tr = row({ open: true, tone: 'muted' })
    expect(tr).toHaveClass('bg-row-open', 'text-foreground')
    expect(tr).not.toHaveClass('text-muted-foreground')
  })

  it('vence o realce: a linha aberta que é interativa não troca de fundo sob o ponteiro', () => {
    const tr = row({ open: true, interactive: true })
    expect(tr).toHaveClass('bg-row-open')
    expect(tr.className).not.toMatch(/hover:/)
  })

  it('sem estar aberta, o tom e o realce seguem como eram', () => {
    const tr = row({ interactive: true, tone: 'muted' })
    expect(tr).toHaveClass('hover:bg-accent', 'text-muted-foreground')
    expect(tr).not.toHaveClass('bg-row-open', BAR)
  })
})

describe('TableCell: a célula que nomeia o registro', () => {
  it('em peso 500 só quando quem usa a diz forte', () => {
    render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell strong>Alice</TableCell>
            <TableCell>alice@test.com</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    )
    expect(screen.getByText('Alice')).toHaveClass('font-medium')
    expect(screen.getByText('alice@test.com')).not.toHaveClass('font-medium')
  })
})
