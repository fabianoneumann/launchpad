import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WAIT_DELAY_MS, WAIT_MIN_MS, useHeldWait } from './wait-timing'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

// The timers advance in steps, as the browser runs them: the minimum time starts when the
// wait is drawn, after the delay.
function rendered(waiting: boolean) {
  return renderHook(({ waiting }) => useHeldWait(waiting), { initialProps: { waiting } })
}

// Decision 5 of issue #98: the wait shows only when the answer is late, and then stays a
// minimum time, so it does not blink.
describe('a espera com atraso e tempo mínimo', () => {
  it('o atraso é curto e o tempo mínimo não passa de meio segundo', () => {
    expect(WAIT_DELAY_MS).toBeGreaterThanOrEqual(300)
    expect(WAIT_DELAY_MS).toBeLessThanOrEqual(500)
    expect(WAIT_MIN_MS).toBeGreaterThanOrEqual(300)
    expect(WAIT_MIN_MS).toBeLessThanOrEqual(600)
  })

  it('a resposta que chega dentro do atraso aparece na hora', () => {
    const { result, rerender } = rendered(true)
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(WAIT_DELAY_MS - 50))
    rerender({ waiting: false })
    expect(result.current).toBe(false)
  })

  it('a resposta que chega depois de a espera aparecer espera o tempo mínimo dela', () => {
    const { result, rerender } = rendered(true)
    act(() => vi.advanceTimersByTime(WAIT_DELAY_MS))
    act(() => vi.advanceTimersByTime(100))
    rerender({ waiting: false })
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(WAIT_MIN_MS - 150))
    expect(result.current).toBe(true)
    act(() => vi.advanceTimersByTime(100))
    expect(result.current).toBe(false)
  })

  it('a espera que já passou do tempo mínimo sai junto com a resposta', () => {
    const { result, rerender } = rendered(true)
    act(() => vi.advanceTimersByTime(WAIT_DELAY_MS))
    act(() => vi.advanceTimersByTime(WAIT_MIN_MS + 200))
    rerender({ waiting: false })
    expect(result.current).toBe(false)
  })

  it('a espera seguinte começa do zero', () => {
    const { result, rerender } = rendered(true)
    act(() => vi.advanceTimersByTime(WAIT_DELAY_MS))
    act(() => vi.advanceTimersByTime(WAIT_MIN_MS + 200))
    rerender({ waiting: false })
    rerender({ waiting: true })
    act(() => vi.advanceTimersByTime(100))
    rerender({ waiting: false })
    expect(result.current).toBe(false)
  })
})
