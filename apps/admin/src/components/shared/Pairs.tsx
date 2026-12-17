import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PairsProps extends ComponentProps<'dl'> {
  /** The label above its value, in one column (a sheet under 1024 px). */
  stacked?: boolean
}

/**
 * The pairs of label and value of the panel: a description list in two columns, the
 * column of the label 200 px wide, one pair every 28 px (lines of 22 with 6 px between
 * them). The colour and the letter live here; the room around the list is the caller's.
 */
export function Pairs({ stacked = false, className, ...props }: PairsProps) {
  return (
    <dl
      data-stacked={stacked ? '' : undefined}
      className={cn(
        'grid',
        stacked
          ? 'grid-cols-[minmax(0,1fr)] [&>dd]:mb-2'
          : 'grid-cols-[200px_minmax(0,1fr)] gap-y-1.5',
        className,
      )}
      {...props}
    />
  )
}

const TONE_CLASS = {
  text: '',
  muted: 'text-muted-foreground',
  danger: 'text-destructive',
} as const

interface PairProps {
  label: string
  /** The value: it wraps by word and, when a word does not fit, at any point. */
  children: ReactNode
  /** Tabular figures: a number, an id, a date. */
  num?: boolean
  /** Medium weight. */
  strong?: boolean
  tone?: keyof typeof TONE_CLASS
}

/** One pair: the label in muted text, the value in the colour of the text. */
export function Pair({ label, children, num = false, strong = false, tone = 'text' }: PairProps) {
  return (
    <>
      <dt className={cn('text-muted-foreground', num && 'tabular-nums')}>{label}</dt>
      <dd
        className={cn(
          'wrap-anywhere',
          num && 'tabular-nums',
          strong && 'font-medium',
          TONE_CLASS[tone],
        )}
      >
        {children}
      </dd>
    </>
  )
}
