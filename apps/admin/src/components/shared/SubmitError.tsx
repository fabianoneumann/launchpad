import type { ReactNode } from 'react'

/**
 * The sentence of a submission that failed for a reason no field answers for (no
 * permission, the server, the network). It goes between the last field and the buttons of
 * the form, and is announced when it appears. The colour and the letter live here, so no
 * screen writes them.
 */
export function SubmitError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-destructive">
      {children}
    </p>
  )
}
