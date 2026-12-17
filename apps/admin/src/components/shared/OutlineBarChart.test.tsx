import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { OutlineBarChart } from './OutlineBarChart'

const data = [
  { month: 'Nov', total: 12 },
  { month: 'Dez', total: 19 },
  { month: 'Jan', total: 8 },
]

// jsdom gives the chart no width and no height, so the library does not draw the surface:
// what is tested here is what stands outside the drawing. The outline, the Tab and the
// tooltip are proved in the browser (`tests/e2e/dashboard-states.spec.ts`).
describe('OutlineBarChart', () => {
  it('a alternativa em texto: um item por barra, com o nome e o valor no mesmo elemento', () => {
    render(<OutlineBarChart data={data} categoryKey="month" valueKey="total" />)

    const items = screen.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['Nov: 12', 'Dez: 19', 'Jan: 8'])
    expect(screen.getByRole('list')).toHaveClass('sr-only')
    // no element whose whole text is only a number
    expect(screen.queryByText('12')).not.toBeInTheDocument()
  })

  it('o contêiner do desenho fica fora da árvore de acessibilidade, e a lista fica nela (no jsdom a superfície não se desenha: o Tab se prova na tela)', () => {
    const { container } = render(
      <OutlineBarChart data={data} categoryKey="month" valueKey="total" />,
    )

    const hidden = container.querySelector('[aria-hidden="true"]')
    expect(hidden).not.toBeNull()
    expect(hidden).toContainElement(container.querySelector('.recharts-responsive-container'))
    expect(hidden).not.toContainElement(screen.getByRole('list'))
    expect(container.querySelector('[tabindex="0"]')).toBeNull()
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
  })

  it('a lista acompanha o dado que o gráfico recebe', () => {
    const { rerender } = render(
      <OutlineBarChart data={data} categoryKey="month" valueKey="total" />,
    )
    rerender(
      <OutlineBarChart data={[{ month: 'Abr', total: 31 }]} categoryKey="month" valueKey="total" />,
    )

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Abr: 31'])
  })
})
