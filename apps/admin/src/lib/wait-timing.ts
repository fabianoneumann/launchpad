import { useState, useEffect } from 'react'

/**
 * The wait shows only when the answer is late (issue #98). For this long nothing of the
 * wait is drawn: the blocks of a region are there, hidden (`WaitBlock`), and the frame of
 * the session draws nothing (the router's `pendingMs`).
 */
export const WAIT_DELAY_MS = 400

/** Once the wait is drawn, it stays at least this long, so it does not blink. */
export const WAIT_MIN_MS = 500

/**
 * Whether a region still shows its wait: while it waits for the answer, and, when the
 * answer came after the wait was drawn (`WAIT_DELAY_MS`), until it has been on screen for
 * `WAIT_MIN_MS`. An answer that comes within the delay is shown at once.
 */
export function useHeldWait(waiting: boolean): boolean {
  // the blocks of this wait have been drawn
  const [drawn, setDrawn] = useState(false)
  // ... and long enough
  const [minOver, setMinOver] = useState(false)

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setDrawn(true), WAIT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [waiting])

  useEffect(() => {
    if (!drawn) return
    const timer = setTimeout(() => setMinOver(true), WAIT_MIN_MS)
    return () => clearTimeout(timer)
  }, [drawn])

  const held = waiting || (drawn && !minOver)
  // the wait is over: the next one starts from nothing
  if (!held && drawn) {
    setDrawn(false)
    setMinOver(false)
  }
  return held
}
