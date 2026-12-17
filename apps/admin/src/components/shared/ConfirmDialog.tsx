import { useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import { SubmitError } from '@/components/shared/SubmitError'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useReturnFocus } from '@/lib/return-focus'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  variant?: 'default' | 'destructive'
  isPending?: boolean
  /** The sentence of a confirmation that failed, between the description and the buttons. */
  error?: string | null
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  variant = 'default',
  isPending = false,
  error = null,
}: ConfirmDialogProps) {
  const returnFocus = useReturnFocus()
  // After the confirmation the screen decides where the focus goes (the row may be gone,
  // the sheet may close): the focus goes back to who opened only when nothing was confirmed.
  const confirmed = useRef(false)
  // What was confirmed may fail and leave the dialog open: leaving by "Cancelar" or by
  // Esc after that is a cancel like any other, and returns the focus to who opened.
  const cancelled = () => {
    confirmed.current = false
  }

  // The confirm button is disabled while its action runs, and the browser takes the focus
  // away from it: when the action ends with the dialog still open (it failed), the focus
  // goes back to it, unless it went somewhere else meanwhile.
  const actionRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (isPending || !open || !confirmed.current) return
    const active = document.activeElement
    if (!active || active === document.body) actionRef.current?.focus()
  }, [isPending, open])

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        // with the action running the dialog stays: its answer is said in it (issue #98)
        if (!next && isPending) return
        onOpenChange(next)
      }}
    >
      <AlertDialogContent
        onOpenAutoFocus={() => {
          confirmed.current = false
          returnFocus.onOpenAutoFocus()
        }}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
          else cancelled()
        }}
        onCloseAutoFocus={(event) => {
          // confirmed: the focus is the screen's, not the dialog's way back to who opened
          if (confirmed.current) event.preventDefault()
          else returnFocus.onCloseAutoFocus(event)
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <SubmitError>{error}</SubmitError>}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={cancelled} disabled={isPending}>
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            ref={actionRef}
            onClick={(event) => {
              // The dialog does not close by itself: the screen closes it when the action
              // is done, and keeps it open with the sentence of the failure when it fails.
              event.preventDefault()
              confirmed.current = true
              onConfirm()
            }}
            disabled={isPending}
            // The colour comes from the variant of the button, never from loose classes:
            // a class passed here would lose to the one of the default variant (issue #78).
            variant={variant}
          >
            {isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
