import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Pair, Pairs } from './Pairs'

describe('Pairs', () => {
  it('é uma lista de descrição: um termo e uma definição por par, na ordem dada', () => {
    render(
      <Pairs>
        <Pair label="Total de Usuários">42</Pair>
        <Pair label="Usuários Ativos">38</Pair>
      </Pairs>,
    )

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Total de Usuários',
      'Usuários Ativos',
    ])
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      '42',
      '38',
    ])
    // each value is the whole text of its element
    expect(screen.getByText('42').tagName).toBe('DD')
  })

  it('duas colunas, com a do rótulo em 200 px e 6 px entre as linhas; o rótulo em texto apagado', () => {
    const { container } = render(
      <Pairs>
        <Pair label="Nome">Alice</Pair>
      </Pairs>,
    )

    const list = container.querySelector('dl')!
    expect(list).toHaveClass('grid', 'grid-cols-[200px_minmax(0,1fr)]', 'gap-y-1.5')
    expect(list).not.toHaveAttribute('data-stacked')
    expect(screen.getByRole('term')).toHaveClass('text-muted-foreground')
    const value = screen.getByRole('definition')
    expect(value).toHaveClass('wrap-anywhere')
    expect(value).not.toHaveClass('text-muted-foreground', 'tabular-nums', 'font-medium')
  })

  it('o valor aceita algarismos alinhados, peso e tom', () => {
    render(
      <Pairs>
        <Pair label="ID" num>
          7
        </Pair>
        <Pair label="Perfil" strong>
          Admin
        </Pair>
        <Pair label="Status" tone="danger">
          Deletado
        </Pair>
        <Pair label="Papel" tone="muted">
          User
        </Pair>
      </Pairs>,
    )

    expect(screen.getByText('7')).toHaveClass('tabular-nums')
    expect(screen.getByText('Admin')).toHaveClass('font-medium')
    expect(screen.getByText('Deletado')).toHaveClass('text-destructive')
    expect(screen.getByText('User')).toHaveClass('text-muted-foreground')
  })

  it('empilhada, uma coluna só, com o rótulo acima do valor', () => {
    const { container } = render(
      <Pairs stacked>
        <Pair label="Nome">Alice</Pair>
      </Pairs>,
    )

    const list = container.querySelector('dl')!
    expect(list).toHaveAttribute('data-stacked')
    expect(list).toHaveClass('grid-cols-[minmax(0,1fr)]')
    expect(list).not.toHaveClass('grid-cols-[200px_minmax(0,1fr)]')
  })

  it('não desenha ícone', () => {
    const { container } = render(
      <Pairs>
        <Pair label="Nome">Alice</Pair>
      </Pairs>,
    )
    expect(container.querySelector('svg')).toBeNull()
  })
})
