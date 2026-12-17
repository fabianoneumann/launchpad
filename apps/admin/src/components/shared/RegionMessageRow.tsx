import type { ReactNode } from 'react'
import { TableCell, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

/** The message of a region that has no rows to show: an error, no permission, nothing found. */
export interface RegionMessage {
  text: string
  /** `danger` for a reading that failed; `muted` when the whole list is only context. */
  tone?: 'text' | 'danger' | 'muted'
  /** `alert` for the sentence of an error; every other sentence is a `status`. */
  role?: 'status' | 'alert'
  /** A second sentence, in muted text, 8 px after the first. */
  secondary?: string
  /** One action, 12 px after the sentence; it goes under the sentence when it does not fit. */
  action?: ReactNode
}

const TONE_CLASS = {
  text: '',
  danger: 'text-destructive',
  muted: 'text-muted-foreground',
} as const

interface RegionMessageRowProps extends Partial<RegionMessage> {
  colSpan: number
  /** A node of the caller in the place of the sentence (the `emptyState` of the data table). */
  children?: ReactNode
}

/**
 * The row a table shows in the place of its rows: one cell over every column, 48 px at
 * least, the sentence on the left, no icon. It keeps the rule under it and never lights
 * up under the pointer.
 */
export function RegionMessageRow({
  colSpan,
  text,
  tone = 'text',
  role = 'status',
  secondary,
  action,
  children,
}: RegionMessageRowProps) {
  return (
    <TableRow data-kind="message">
      {/* 48 px with the rule: 7.5 px above and below a 32 px action, and half the rule each */}
      <TableCell colSpan={colSpan} className="h-12 py-[7.5px] whitespace-normal">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {children ?? (
            <div className="flex flex-wrap gap-x-2">
              <span role={role} className={cn(TONE_CLASS[tone])}>
                {text}
              </span>
              {secondary && <span className="text-muted-foreground">{secondary}</span>}
            </div>
          )}
          {action}
        </div>
      </TableCell>
    </TableRow>
  )
}
