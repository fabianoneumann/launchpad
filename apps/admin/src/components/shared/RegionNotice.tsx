import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RegionMessage } from './RegionMessageRow'

const TONE_CLASS = {
  text: '',
  danger: 'text-destructive',
  muted: 'text-muted-foreground',
} as const

interface RegionNoticeProps extends Partial<RegionMessage> {
  /** A node of the caller in the place of the sentence. */
  children?: ReactNode
}

/**
 * The sentence a region shows in the place of its content (a reading that failed, no
 * permission, nothing to show): 16/22, on the left, no icon and no box, with one optional
 * action 12 px after it, which goes under the sentence, 8 px below, when it does not fit.
 * A sentence in danger is an `alert`; every other one is a `status`, unless the caller
 * says otherwise. The colour and the letter live here; the room around it is the caller's.
 */
export function RegionNotice({
  text,
  tone = 'text',
  role = tone === 'danger' ? 'alert' : 'status',
  secondary,
  action,
  children,
}: RegionNoticeProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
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
  )
}
