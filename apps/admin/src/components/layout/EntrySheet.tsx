import type { ReactNode } from 'react'

/** The stage of the entry screens: the `main` of the page, on the plane of the drawer. */
export function EntryStage({ children }: { children: ReactNode }) {
  return <main className="entry-stage">{children}</main>
}
