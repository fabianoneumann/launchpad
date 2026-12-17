import { useEffect, useRef, useState, type RefObject } from 'react'
import { isAxiosError } from 'axios'
import type { UseQueryResult } from '@tanstack/react-query'
import { useHeldWait } from './wait-timing'

/** What a region that reads shows, one thing at a time. */
export type ReadRegionState = 'waiting' | 'forbidden' | 'readError' | 'data'

interface ReadRegionOptions {
  /**
   * A region with a form: the data on screen wins over a later reading that fails. Without
   * it the region is pure reading, as the users list is, and the failure wins over older data.
   */
  dataFirst?: boolean
  /**
   * A reading that asks only for a session: a 403 is a reading error like any other, with
   * its "Tentar de novo".
   */
  noForbidden?: boolean
}

/**
 * The state of a region that shows one reading, and its "Tentar de novo".
 *
 * The order, as in the users list: waiting; no permission (403); reading error (anything
 * else), even with older data kept; data. With `dataFirst`, the data comes before the three.
 * The wait is the reading with no answer at all (held with no network too) or the one
 * "Tentar de novo" asked for: a reading the client makes again by itself, with a sentence
 * on screen, does not take the region back to the wait.
 *
 * The focus, as in the users list: the button leaves the tree while the region waits, so
 * when it had the focus the focus goes to the title of the page; it comes back to the
 * button if the reading fails again and the focus is still on the title, and stays on the
 * title when the reading works.
 */
export function useReadRegion<T>(
  query: Pick<
    UseQueryResult<T>,
    'data' | 'error' | 'isPending' | 'isError' | 'isSuccess' | 'fetchStatus' | 'refetch'
  >,
  titleRef: RefObject<HTMLElement | null>,
  { dataFirst = false, noForbidden = false }: ReadRegionOptions = {},
) {
  const { data, error, isPending, isError, isSuccess, fetchStatus, refetch } = query
  const retryRef = useRef<HTMLButtonElement>(null)
  // The reading "Tentar de novo" asked for: while it does not answer, the region waits.
  const [retryAsked, setRetryAsked] = useState(false)
  // The retry button had the focus when it was pressed: it is owed the focus back if the
  // reading fails again.
  const retryHadFocus = useRef(false)
  const retryFocused = useRef(false)

  // The failure the region is showing. With no data kept, a reading the client makes again
  // by itself starts over and the query forgets its error meanwhile: the sentence on screen
  // stays until an answer comes.
  const [lastError, setLastError] = useState<unknown>(null)
  if (error && error !== lastError) setLastError(error)
  else if (isSuccess && lastError !== null) setLastError(null)
  const failure = isError ? error : isPending ? lastError : null

  const hasData = data !== undefined
  const retrying = retryAsked && fetchStatus !== 'idle'
  // The wait shows only when the answer is late, and then stays the minimum time.
  const waiting = useHeldWait(retrying || (isPending && !failure))

  let state: ReadRegionState
  if (dataFirst && hasData) state = 'data'
  else if (waiting) state = 'waiting'
  else if (failure) {
    const forbidden = isAxiosError(failure) && failure.response?.status === 403
    state = forbidden && !noForbidden ? 'forbidden' : 'readError'
  } else state = 'data'

  const regionWaits = state === 'waiting'
  const showRetry = state === 'readError'

  function retry() {
    retryHadFocus.current = document.activeElement === retryRef.current
    if (retryHadFocus.current) titleRef.current?.focus()
    setRetryAsked(true)
    void refetch().finally(() => setRetryAsked(false))
  }

  // The retry failed again: the button is back, and takes the focus it had, unless the
  // focus has gone elsewhere meanwhile. When the retry works, the focus stays on the title.
  useEffect(() => {
    if (regionWaits || !retryHadFocus.current) return
    retryHadFocus.current = false
    if (showRetry && document.activeElement === titleRef.current) retryRef.current?.focus()
  }, [regionWaits, showRetry, titleRef])

  // Two regions of one page share its title. When the focus leaves the title for anything
  // but this button, the person has moved on: this region is not owed the focus any more
  // (otherwise the first of two retries to fail would take it from the other one).
  useEffect(() => {
    const title = titleRef.current
    if (!title) return
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget !== retryRef.current) retryHadFocus.current = false
    }
    title.addEventListener('focusout', onFocusOut)
    return () => title.removeEventListener('focusout', onFocusOut)
  }, [titleRef])

  // The button also leaves when a reading the client made by itself brings another state.
  // If the focus was on it, it goes to the title, not to the body.
  useEffect(() => {
    if (showRetry || !retryFocused.current) return
    retryFocused.current = false
    if (!document.activeElement || document.activeElement === document.body) {
      titleRef.current?.focus()
    }
  }, [showRetry, titleRef])

  return {
    state,
    /** For the "Tentar de novo" button of the region. */
    retryProps: {
      ref: retryRef,
      onClick: retry,
      onFocus: () => {
        retryFocused.current = true
      },
      onBlur: () => {
        retryFocused.current = false
      },
    },
  }
}
