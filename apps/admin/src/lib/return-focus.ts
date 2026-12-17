import { useRef } from 'react'

/**
 * The dialogs of the panel are opened by state, with no trigger of their own, so the base
 * component does not know who opened them and leaves the focus on the page when they close.
 * These two handlers go on the content of the dialog: the first remembers who had the focus
 * when it opened, the second gives the focus back, if that element is still on the page.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null)

  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null
    },
    onCloseAutoFocus: (event: Event) => {
      const element = opener.current
      opener.current = null
      if (element?.isConnected) {
        event.preventDefault()
        element.focus()
      }
    },
  }
}
