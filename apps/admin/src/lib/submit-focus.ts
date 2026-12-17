import { useEffect, useRef } from 'react'

/**
 * A submit button is disabled while its form is being sent, and the browser takes the focus
 * away from a control that becomes disabled: it falls on the page. The handler goes on the
 * form and remembers the control that had the focus when the submission started; when the
 * submission ends, if the focus fell on the page and that control is still there, it takes
 * the focus back. Nothing else moves the focus: not the sentence of a failure, not a field
 * the validation already focused, not a submission that left the form behind.
 */
export function useFocusKeptOverSubmit(isSubmitting: boolean) {
  const held = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (isSubmitting) return
    const element = held.current
    held.current = null
    if (element?.isConnected && document.activeElement === document.body) element.focus()
  }, [isSubmitting])

  return {
    onSubmitCapture: () => {
      const active = document.activeElement
      held.current = active instanceof HTMLElement && active !== document.body ? active : null
    },
  }
}
