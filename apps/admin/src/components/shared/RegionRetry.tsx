import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { REGION_TEXTS } from '@/lib/region-texts'

/**
 * "Tentar de novo": the one action of a reading error, after the sentence of the region.
 * Outline, 32 px, no icon. What it reads again and where the focus goes are the caller's
 * (`lib/use-read-region.ts`).
 */
export function RegionRetry(props: Omit<ComponentProps<typeof Button>, 'children'>) {
  return (
    <Button type="button" variant="outline" size="sm" {...props}>
      {REGION_TEXTS.retry}
    </Button>
  )
}
