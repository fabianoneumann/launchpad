import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SheetSurface } from './SheetSurface'

describe('SheetSurface', () => {
  it('é uma caixa sem papel, em bloco, com a classe da superfície e a de layout de quem usa', () => {
    render(
      <SheetSurface className="max-w-lg" data-testid="sheet">
        conteúdo
      </SheetSurface>,
    )

    const sheet = screen.getByTestId('sheet')
    expect(sheet.tagName).toBe('DIV')
    expect(sheet).toHaveClass('sheet-surface', 'max-w-lg')
    expect(sheet).toHaveAttribute('data-edge', 'block')
    expect(sheet).not.toHaveAttribute('data-edge-1024')
    expect(sheet).not.toHaveAttribute('data-edge-1920')
    expect(sheet).toHaveTextContent('conteúdo')
  })

  it('como seção com nome, é uma região, e leva os atributos de quem usa', () => {
    render(
      <SheetSurface as="section" aria-label="Resumo" aria-busy={true}>
        conteúdo
      </SheetSurface>,
    )

    const region = screen.getByRole('region', { name: 'Resumo' })
    expect(region.tagName).toBe('SECTION')
    expect(region).toHaveAttribute('aria-busy', 'true')
  })

  it('a tela diz a borda de cada janela, e o desenho de cada uma é do CSS da superfície', () => {
    render(
      <SheetSurface
        edge="block"
        edgeFrom1024="right"
        edgeFrom1280="right"
        edgeFrom1920="docked"
        data-testid="sheet"
      />,
    )

    const sheet = screen.getByTestId('sheet')
    expect(sheet).toHaveAttribute('data-edge', 'block')
    expect(sheet).toHaveAttribute('data-edge-1024', 'right')
    expect(sheet).toHaveAttribute('data-edge-1280', 'right')
    expect(sheet).toHaveAttribute('data-edge-1920', 'docked')
    // no radius, line or shadow written on the element: they come from the stylesheet
    expect(sheet.getAttribute('style')).toBeNull()
    expect(sheet.className).toBe('sheet-surface')
  })
})
