import { Search } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SearchFieldProps = Omit<ComponentProps<typeof Input>, 'inputSize' | 'type'>

/**
 * The search field of a list: the 32 px input with a magnifier inside, on the left. The
 * magnifier is decoration (out of the tree and of the Tab order, and it takes no click);
 * `className` goes to the box around the two, for layout.
 */
export function SearchField({ className, ...props }: SearchFieldProps) {
  return (
    <div className={cn('relative', className)}>
      <Search
        aria-hidden="true"
        strokeWidth={1.5}
        className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      {/* the text starts at 32 px from the outer edge: 31 px of padding and 1 px of outline */}
      <Input type="text" inputSize="sm" className="pl-[31px]" {...props} />
    </div>
  )
}
