import { useEffect, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

/** How long the renewal of the session may take before anything is drawn. */
export const SESSION_OPENING_DELAY_MS = 400

/**
 * What the window shows while the session is being renewed: the plane of the drawer (the
 * `body`) and, once the wait passes 400 ms, one block where the page title will be. No
 * menu, no top bar and no text: the session does not exist yet.
 */
export function SessionOpening() {
  const [late, setLate] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setLate(true), SESSION_OPENING_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  if (!late) return null

  return (
    <div className="session-opening" aria-busy="true">
      <Skeleton className="h-[30px] w-60" />
    </div>
  )
}
