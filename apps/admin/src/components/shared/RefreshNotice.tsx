import type { ComponentProps } from 'react'
import { REGION_TEXTS } from '@/lib/region-texts'
import { RegionNotice } from './RegionNotice'
import { RegionRetry } from './RegionRetry'

/**
 * The line over data kept on screen when the reading made again fails (issue #98): "Não
 * foi possível atualizar os dados." and "Tentar de novo", as the sentence of a reading
 * error (`RegionNotice`). The data stays; what the button reads again and where the focus
 * goes are the caller's (`lib/use-read-region.ts`). `className` is for its room only.
 */
export function RefreshNotice({
  retryProps,
  className,
}: {
  retryProps: Omit<ComponentProps<typeof RegionRetry>, 'children'>
  className?: string
}) {
  return (
    <div className={className} data-kind="refresh-notice">
      <RegionNotice
        text={REGION_TEXTS.refreshError}
        tone="danger"
        action={<RegionRetry {...retryProps} />}
      />
    </div>
  )
}
