import type { TdHTMLAttributes } from 'react'
import { WaitBlock } from '@/components/shared/WaitBlock'
import { TableCell, TableRow } from '@/components/ui/table'

export interface WaitColumn {
  id: string
  /** A column of text waits with a bar; a column of icons (no header) waits empty. */
  bar: boolean
  attrs?: TdHTMLAttributes<HTMLTableCellElement> & { 'data-label'?: string }
}

/**
 * The rows a table shows while its reading does not answer: as many as the page will
 * hold, each with the height and the rule of a row, and a 12 px bar in each column of
 * text. They are out of the accessibility tree (the table says `aria-busy`) and never
 * light up under the pointer.
 */
export function WaitRows({ rows, columns }: { rows: number; columns: WaitColumn[] }) {
  return Array.from({ length: rows }, (_, index) => (
    <TableRow key={index} data-kind="wait" aria-hidden="true" inert>
      {columns.map((column) => (
        <TableCell key={column.id} {...column.attrs}>
          {column.bar && <WaitBlock className="h-3 w-[60%]" />}
        </TableCell>
      ))}
    </TableRow>
  ))
}
