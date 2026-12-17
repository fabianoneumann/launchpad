import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The classes the theme of the panel adds (the `@theme` block of `src/index.css`): without
// this, a `rounded-*` passed by a screen would not replace `rounded-control`, and a text
// colour would be taken for a rival of the size `text-section`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ['surface', 'control', 'mark'],
      text: ['section'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
