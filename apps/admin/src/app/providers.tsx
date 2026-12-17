import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import type { CSSProperties, ReactNode } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { queryClient } from '@/lib/react-query/query-client'

// The Toaster spreads what it receives after its own `style`, so this one replaces the
// whole block: it carries the four variables (background, text, outline and radius).
const TOAST_SKIN = {
  '--normal-bg': 'var(--u-sheet)',
  '--normal-text': 'var(--u-text)',
  '--normal-border': 'var(--u-field)',
  '--border-radius': 'var(--u-radius-control)',
} as CSSProperties

// The toast is drawn by a library, with its own style sheet: what the four variables do
// not reach (the shadow, the letter) goes here, on each toast.
const TOAST_OPTIONS = {
  style: {
    boxShadow: 'none',
    fontFamily: 'var(--u-font)',
    fontSize: 'var(--u-body-size)',
    lineHeight: 'var(--u-body-lh)',
  },
  classNames: { title: 'font-normal! leading-(--u-body-lh)! wrap-anywhere' },
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" storageKey="admin-theme">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster style={TOAST_SKIN} toastOptions={TOAST_OPTIONS} />
      </ThemeProvider>
    </QueryClientProvider>
  )
}
