import type { CSSProperties } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { WAIT_DELAY_MS } from '@/lib/wait-timing'
import { cn } from '@/lib/utils'

/**
 * A block of a wait (issue #98): drawn when the wait starts and hidden for
 * `WAIT_DELAY_MS`, so an answer that comes within it shows nothing of the wait
 * (`styles/wait.css`). The region holds it on screen the minimum time with `useHeldWait`.
 * `className` is for its size only.
 */
export function WaitBlock({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <Skeleton
      className={cn('wait-block', className)}
      style={{ '--wait-delay': `${WAIT_DELAY_MS}ms` } as CSSProperties}
      {...props}
    />
  )
}
