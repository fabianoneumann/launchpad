'use no memo'

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { RegionMessageRow, type RegionMessage } from '@/components/shared/RegionMessageRow'
import { WaitRows } from '@/components/shared/WaitRows'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useRef, type HTMLAttributes, type ReactNode, useLayoutEffect } from 'react'

/**
 * Attributes a caller may put on a column (header and cells) or on the pagination footer.
 * `data-label` is the name of the column, for a screen that regroups the cells of a row.
 */
export type DataTableRegionAttrs = Pick<
  HTMLAttributes<HTMLElement>,
  'className' | 'aria-hidden' | 'inert'
> & { 'data-label'?: string }

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const DEFAULT_PAGE_SIZE = 20

/** The waiting rows of a table with no pagination. */
const WAIT_ROWS_WITHOUT_PAGINATION = 5

const DEFAULT_EMPTY_TEXT = 'Nenhum resultado encontrado.'

interface DataTableProps<T> {
  columns: ColumnDef<T>[]
  data: T[]
  isLoading?: boolean
  /**
   * The body says nothing: the header stands over no row. For a region whose failure
   * another surface on screen speaks for (the list under the open user sheet, issue #98).
   */
  blank?: boolean
  rowCount?: number
  pagination?: {
    page: number
    pageSize: number
    onPageChange: (page: number) => void
    onPageSizeChange?: (size: number) => void
  }
  rowClassName?: (row: T) => string
  /** The row of the record a sheet is showing: the table gives it the ground and the bar. */
  isRowOpen?: (row: T) => boolean
  /** The column that names the record: its cell goes in medium weight in the open row. */
  rowTitleColumn?: string
  /**
   * The table is only context (the list under a covered sheet): every row and every
   * message in muted text, no row lit under the pointer. The open row keeps its own.
   */
  context?: boolean
  /** A row the caller says is muted (a deleted record): the table gives it the tone. */
  isRowMuted?: (row: T) => boolean
  /**
   * The message the caller decided the region shows in the place of the rows (an error,
   * no permission, a page out of range). It comes before the empty state.
   */
  message?: RegionMessage
  /** What to show with no rows: a message, or a node of the caller. */
  emptyState?: RegionMessage | ReactNode
  columnAttrs?: (columnId: string) => DataTableRegionAttrs | undefined
  paginationAttrs?: DataTableRegionAttrs
}

function formatResultCount(total: number): string {
  return total === 1 ? '1 resultado' : `${total} resultados`
}

function isRegionMessage(value: unknown): value is RegionMessage {
  return typeof value === 'object' && value !== null && 'text' in value
}

/**
 * The region of the table shows one thing, in this order: the waiting rows, the message
 * of the caller, the empty state, the rows. The header stands in all of them.
 */
export function DataTable<T>({
  columns,
  data,
  isLoading,
  blank = false,
  rowCount,
  pagination,
  rowClassName,
  isRowOpen,
  rowTitleColumn,
  context = false,
  isRowMuted,
  message,
  emptyState,
  columnAttrs,
  paginationAttrs,
}: DataTableProps<T>) {
  const pageSize = pagination?.pageSize ?? DEFAULT_PAGE_SIZE

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    rowCount,
    state: {
      pagination: {
        pageIndex: (pagination?.page ?? 1) - 1,
        pageSize,
      },
    },
    onPaginationChange: (updater) => {
      const next =
        typeof updater === 'function'
          ? updater({
              pageIndex: (pagination?.page ?? 1) - 1,
              pageSize,
            })
          : updater
      pagination?.onPageChange(next.pageIndex + 1)
    },
  })

  const showPagination = pagination !== undefined && rowCount !== undefined && rowCount > 0

  // The footer leaves the page while the caller gives no total (the first reading of a
  // list); the caller keeps it while another page of the same list is read. The control of
  // the footer that was used is owed the focus, so the focus is not left on the body: when
  // the footer comes back, or at once when that control became disabled (the arrow of the
  // last page). It is given only if nobody took it meanwhile.
  const footerRef = useRef<HTMLDivElement>(null)
  const focusOwed = useRef<'previous' | 'next' | 'size' | null>(null)
  const page = pagination?.page
  // before the paint: no frame is drawn with the focus on the page
  useLayoutEffect(() => {
    const owed = focusOwed.current
    const footer = footerRef.current
    if (!owed || !showPagination || !footer) return
    focusOwed.current = null
    const active = document.activeElement
    const free =
      !active ||
      active === document.body ||
      (active instanceof HTMLButtonElement && active.disabled)
    if (!free) return
    const control = (name: string) =>
      footer.querySelector<HTMLElement>(`[aria-label="${name}"]:not(:disabled)`)
    const previous = control('Página anterior')
    const next = control('Próxima página')
    const size = control('Itens por página')
    // the arrow that was used may be disabled now (the first or the last page): the other one
    const order =
      owed === 'size'
        ? [size, next, previous]
        : owed === 'next'
          ? [next, previous, size]
          : [previous, next, size]
    order.find((element) => element)?.focus()
  }, [showPagination, page, pageSize])
  const rows = table.getRowModel().rows

  // As context, a message takes the muted tone whatever its own.
  const inContext = (shown: RegionMessage): RegionMessage =>
    context ? { ...shown, tone: 'muted' } : shown

  function region() {
    if (isLoading) {
      return (
        <WaitRows
          rows={pagination?.pageSize ?? WAIT_ROWS_WITHOUT_PAGINATION}
          columns={table.getAllLeafColumns().map((column) => ({
            id: column.id,
            bar: column.columnDef.header !== '',
            attrs: columnAttrs?.(column.id),
          }))}
        />
      )
    }
    if (blank) return null
    if (message) return <RegionMessageRow colSpan={columns.length} {...inContext(message)} />
    if (rows.length === 0) {
      if (isRegionMessage(emptyState)) {
        return <RegionMessageRow colSpan={columns.length} {...inContext(emptyState)} />
      }
      if (emptyState)
        return <RegionMessageRow colSpan={columns.length}>{emptyState}</RegionMessageRow>
      return (
        <RegionMessageRow colSpan={columns.length} {...inContext({ text: DEFAULT_EMPTY_TEXT })} />
      )
    }
    return rows.map((row) => {
      const open = isRowOpen?.(row.original) ?? false
      return (
        <TableRow
          key={row.id}
          data-kind="data"
          interactive={!context}
          tone={context || isRowMuted?.(row.original) ? 'muted' : 'default'}
          open={open}
          className={rowClassName?.(row.original)}
        >
          {row.getVisibleCells().map((cell) => (
            <TableCell
              key={cell.id}
              strong={open && cell.column.id === rowTitleColumn}
              {...columnAttrs?.(cell.column.id)}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </TableCell>
          ))}
        </TableRow>
      )
    })
  }

  return (
    <div>
      <div data-slot="data-table-frame">
        <Table aria-busy={isLoading ? true : undefined}>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} {...columnAttrs?.(header.column.id)}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>{region()}</TableBody>
        </Table>
      </div>

      {showPagination && pagination && (
        // Three groups on one line when they fit, the middle one centred on the table;
        // when they do not, the pagination goes to a second line, centred.
        <div
          ref={footerRef}
          data-slot="data-table-pagination"
          {...paginationAttrs}
          className={cn('@container mt-4', paginationAttrs?.className)}
        >
          <div className="grid grid-cols-2 items-center gap-y-2 @md:grid-cols-[1fr_auto_1fr]">
            <div className="flex min-w-0 justify-start">
              {pagination.onPageSizeChange ? (
                <Select
                  value={String(pagination.pageSize)}
                  onValueChange={(v) => {
                    focusOwed.current = 'size'
                    pagination.onPageSizeChange?.(Number(v))
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-auto min-w-12 justify-between"
                    aria-label="Itens por página"
                  >
                    <SelectValue>
                      <span className="tabular-nums">{pagination.pageSize}</span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} por página
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>

            <div className="order-last col-span-2 flex items-center justify-center gap-2 @md:order-none @md:col-span-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="border-0"
                aria-label="Página anterior"
                onClick={() => {
                  focusOwed.current = 'previous'
                  pagination.onPageChange(pagination.page - 1)
                }}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronLeft aria-hidden="true" strokeWidth={1.5} />
              </Button>
              <span className="min-w-14 text-center text-sm tabular-nums text-foreground">
                {pagination.page} / {table.getPageCount()}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="border-0"
                aria-label="Próxima página"
                onClick={() => {
                  focusOwed.current = 'next'
                  pagination.onPageChange(pagination.page + 1)
                }}
                disabled={!table.getCanNextPage()}
              >
                <ChevronRight aria-hidden="true" strokeWidth={1.5} />
              </Button>
            </div>

            <p className="text-right text-sm tabular-nums text-muted-foreground">
              {formatResultCount(rowCount)}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
