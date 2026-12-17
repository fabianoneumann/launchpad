import { useRef } from 'react'
import { Loader2 } from 'lucide-react'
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

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          confirmed.current = false
          returnFocus.onOpenAutoFocus()
        }}
        onEscapeKeyDown={cancelled}
        onCloseAutoFocus={(event) => {
          if (!confirmed.current) returnFocus.onCloseAutoFocus(event)
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={cancelled}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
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
