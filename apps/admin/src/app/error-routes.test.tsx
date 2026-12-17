import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Route as ForbiddenRoute } from './routes/403'
import { Route as NotFoundRoute } from './routes/$'

describe.each([
  ['403', ForbiddenRoute, 'Você não tem permissão para acessar esta página'],
  ['404', NotFoundRoute, 'Página não encontrada'],
])('a tela %s', (code, route, sentence) => {
  // issue #98, decision 19: the header "launchpad", as the other entry screens
  it('tem o cabeçalho "launchpad", o número como h1, a frase e o link de volta ao painel', () => {
    const Page = route.options.component!
    render(<Page />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(code)
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.getByText(sentence)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao painel' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByText('launchpad').tagName).toBe('P')
    expect(screen.getByText('Painel de administração').tagName).toBe('P')
    expect(document.querySelectorAll('svg')).toHaveLength(0)
  })
})
