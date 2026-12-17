import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, render } from '@testing-library/react'
import { SessionOpening, SESSION_OPENING_DELAY_MS } from './SessionOpening'

afterEach(() => {
  vi.useRealTimers()
})

describe('SessionOpening — abrindo a sessão', () => {
  it('não desenha nada enquanto a espera não passa de 400 ms', () => {
    vi.useFakeTimers()
    const { container } = render(<SessionOpening />)

    act(() => vi.advanceTimersByTime(SESSION_OPENING_DELAY_MS - 1))

    expect(SESSION_OPENING_DELAY_MS).toBe(400)
    expect(container).toBeEmptyDOMElement()
  })

  it('depois de 400 ms mostra um bloco de espera só, sem texto', () => {
    vi.useFakeTimers()
    const { container } = render(<SessionOpening />)

    act(() => vi.advanceTimersByTime(SESSION_OPENING_DELAY_MS))

    const blocks = container.querySelectorAll('[data-slot="skeleton"]')
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toHaveClass('animate-pulse')
    expect(container).toHaveTextContent('')
  })

  it('some com a resposta: desmontado antes dos 400 ms, não chega a aparecer', () => {
    vi.useFakeTimers()
    const { container, unmount } = render(<SessionOpening />)

    act(() => vi.advanceTimersByTime(200))
    unmount()
    act(() => vi.advanceTimersByTime(1000))

    expect(container).toBeEmptyDOMElement()
  })
})
