import type { ReactNode } from 'react'
import { proofStageAttrs } from '@/dev/proof'
import type { SheetLayout } from '../lib/sheet-layout'
import '../users-stage.css'

interface UsersStageProps {
  /** The drawing of the sheet; absent in `/users`, where there is no sheet. */
  layout?: SheetLayout
  children: ReactNode
}

/** The content area of `/users` and `/users/$id`: the tokens and the typeface hold in here. */
export function UsersStage({ layout, children }: UsersStageProps) {
  return (
    <div
      className="users-stage"
      data-layout={layout}
      data-list={layout === 'covered' ? 'context' : undefined}
      {...proofStageAttrs()}
    >
      {children}
    </div>
  )
}
