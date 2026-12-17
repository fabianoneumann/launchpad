import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { SessionOpening } from './SessionOpening'

// The delay and the minimum time of this wait are the router's (`pendingMs` and
// `pendingMinMs` of `_layout` and `login`, from `lib/wait-timing.ts`, issue #98): see the
// tests of the two routes.
describe('SessionOpening — abrindo a sessão', () => {
  it('mostra um bloco de espera só, sem texto', () => {
    const { container } = render(<SessionOpening />)

    const blocks = container.querySelectorAll('[data-slot="skeleton"]')
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toHaveClass('animate-pulse')
    expect(container).toHaveTextContent('')
  })
})
