'use client'

import type * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

// The roles are written out: under 1024 px the users list lays each row out as a block
// (a `display` other than the table ones), and a browser drops the implicit table roles then.

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table
        role="table"
        data-slot="table"
        className={cn('w-full caption-bottom text-sm text-foreground', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return <thead role="rowgroup" data-slot="table-header" className={className} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return <tbody role="rowgroup" data-slot="table-body" className={className} {...props} />
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)}
      {...props}
    />
  )
}

// Every row carries the rule under it, the last one too. Only a row of data says
// `interactive`: the header, a message and the waiting rows never light up under the pointer.
// The open row (the record a sheet is showing) wins over the other two variants: it keeps
// the colour of the text when its record is muted, and its own ground under the pointer.
// The three are written apart, so no class of one has to beat a class of another.
const tableRowVariants = cva('border-b border-border', {
  variants: {
    interactive: {
      true: '',
      false: '',
    },
    tone: {
      default: '',
      muted: '',
    },
    open: {
      true: 'bg-row-open text-foreground [&>:first-child]:[box-shadow:inset_4px_0_0_var(--ring)]',
      false: '',
    },
  },
  compoundVariants: [
    { open: false, interactive: true, className: 'hover:bg-accent' },
    { open: false, tone: 'muted', className: 'text-muted-foreground' },
  ],
  defaultVariants: {
    interactive: false,
    tone: 'default',
    open: false,
  },
})

function TableRow({
  className,
  interactive,
  tone,
  open,
  ...props
}: React.ComponentProps<'tr'> & VariantProps<typeof tableRowVariants>) {
  return (
    <tr
      role="row"
      data-slot="table-row"
      className={cn(tableRowVariants({ interactive, tone, open }), className)}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      role="columnheader"
      data-slot="table-head"
      className={cn(
        'h-8 px-2 py-0 text-left align-middle text-sm font-normal whitespace-nowrap text-muted-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className,
      )}
      {...props}
    />
  )
}

// No colour of its own: a cell takes the colour of its row, and the row that of the table.
// `strong` is the cell that names the record of an open row: medium weight.
const tableCellVariants = cva(
  'h-8 px-2 py-0 align-middle text-sm whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
  {
    variants: {
      strong: {
        true: 'font-medium',
        false: '',
      },
    },
    defaultVariants: {
      strong: false,
    },
  },
)

function TableCell({
  className,
  strong,
  ...props
}: React.ComponentProps<'td'> & VariantProps<typeof tableCellVariants>) {
  return (
    <td
      role="cell"
      data-slot="table-cell"
      className={cn(tableCellVariants({ strong }), className)}
      {...props}
    />
  )
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('mt-4 text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
