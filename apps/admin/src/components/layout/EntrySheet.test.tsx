import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { EntrySheet } from './EntrySheet'

describe('EntrySheet', () => {
  it('é o main da página, com o título recebido como h1 e a descrição', () => {
    render(
      <EntrySheet title="Entrar no painel" description="Acesse com suas credenciais">
        <p>corpo</p>
      </EntrySheet>,
    )
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Entrar no painel')
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByText('Acesse com suas credenciais')).toBeInTheDocument()
    expect(screen.getByText('corpo')).toBeInTheDocument()
  })

  it('sem a propriedade, não desenha o cabeçalho do produto', () => {
    render(
      <EntrySheet title="404" description="Página não encontrada">
        <p>corpo</p>
      </EntrySheet>,
    )
    expect(screen.queryByText('launchpad')).toBeNull()
    expect(screen.queryByText('Painel de administração')).toBeNull()
  })

  it('com a propriedade, o nome do produto e a linha são parágrafos, e não títulos', () => {
    render(
      <EntrySheet brand title="Recuperar senha" description="Informe seu e-mail">
        <p>corpo</p>
      </EntrySheet>,
    )
    expect(screen.getByText('launchpad').tagName).toBe('P')
    expect(screen.getByText('Painel de administração').tagName).toBe('P')
    expect(screen.getAllByRole('heading')).toHaveLength(1)
  })

  it('sem estado, nenhum ícone', () => {
    render(
      <EntrySheet title="Redefinir senha" description="Crie uma nova senha">
        <p>corpo</p>
      </EntrySheet>,
    )
    expect(document.querySelectorAll('svg')).toHaveLength(0)
  })

  it.each([
    ['confirmed', 'Senha redefinida com sucesso', false],
    ['invalid', 'Link inválido ou expirado', true],
  ] as const)(
    'estado %s: um ícone de 20 px escondido, ao lado da descrição que o diz',
    (state, text, danger) => {
      render(
        <EntrySheet title="Redefinir senha" description={text} state={state}>
          <p>corpo</p>
        </EntrySheet>,
      )
      const icons = document.querySelectorAll('svg')
      expect(icons).toHaveLength(1)
      expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
      expect(icons[0]).toHaveAttribute('width', '20')
      expect(icons[0]).toHaveAttribute('stroke-width', '1.5')
      expect(icons[0].classList.contains('entry-state-icon-invalid')).toBe(danger)
      // the icon and the words are in the same paragraph
      expect(icons[0].parentElement).toBe(screen.getByText(text).parentElement)
    },
  )
})
