import type { ReactNode } from 'react'
import { TableCell, TableRow } from '@/components/ui/table'
import { RegionNotice } from './RegionNotice'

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

interface RegionMessageRowProps extends Partial<RegionMessage> {
  colSpan: number
  /** A node of the caller in the place of the sentence (the `emptyState` of the data table). */
  children?: ReactNode
}

/**
 * The row a table shows in the place of its rows: one cell over every column, 48 px at
 * least, with the sentence of the region (`RegionNotice`) inside. It keeps the rule under
 * it and never lights up under the pointer.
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
        <RegionNotice text={text} tone={tone} role={role} secondary={secondary} action={action}>
          {children}
        </RegionNotice>
      </TableCell>
    </TableRow>
  )
}
