import type * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

// The height is the only thing a size changes. The prop is `inputSize`: `size` is an
// attribute of the `input` element itself.
const inputVariants = cva(
  'w-full min-w-0 rounded-control border border-input bg-transparent px-3 py-1 text-sm text-foreground selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-border disabled:text-muted-foreground aria-invalid:border-destructive',
  {
    variants: {
      inputSize: {
        default: 'h-10',
        sm: 'h-8',
      },
    },
    defaultVariants: {
      inputSize: 'default',
    },
  },
)

function Input({
  className,
  type,
  inputSize,
  ...props
}: React.ComponentProps<'input'> & VariantProps<typeof inputVariants>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(inputVariants({ inputSize }), className)}
      {...props}
    />
  )
}

export { Input, inputVariants }
