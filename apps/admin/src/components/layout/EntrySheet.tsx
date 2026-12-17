import type { ReactNode } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PRODUCT_NAME } from '@/lib/product'

/** The state a description says, repeated by the icon at its left. */
export type EntryState = 'confirmed' | 'invalid'

interface EntrySheetProps {
  /** The `h1` of the screen. */
  title: string
  /** The line under the title; it changes with the state of the screen. */
  description: string
  /** The name of the product, the line under it and the rule: every entry screen, 403 and 404 too. */
  brand?: boolean
  state?: EntryState
  children: ReactNode
}

const STATE_ICON = { confirmed: CheckCircle2, invalid: XCircle }

/**
 * The sheet of the entry screens (login, forgot password, reset password, 403 and 404): the
 * `main` of the page on the plane of the drawer, and one sheet in the same place in the
 * five. The position, the skin, the letter of the header, of the title and of the
 * description and the colour of the state icon live in `styles/entry.css`; a screen passes
 * the texts and its body.
 */
export function EntrySheet({
  title,
  description,
  brand = false,
  state,
  children,
}: EntrySheetProps) {
  const StateIcon = state ? STATE_ICON[state] : null

  return (
    <main className="entry-stage">
      <div className="entry-sheet">
        {brand && (
          <div className="entry-brand">
            <p className="entry-brand-name">{PRODUCT_NAME}</p>
            <p className="entry-brand-line">Painel de administração</p>
          </div>
        )}
        <h1 className="entry-title">{title}</h1>
        <p className="entry-description">
          {StateIcon && (
            <StateIcon
              size={20}
              strokeWidth={1.5}
              aria-hidden="true"
              className={cn('entry-state-icon', state === 'invalid' && 'entry-state-icon-invalid')}
            />
          )}
          <span>{description}</span>
        </p>
        <div className="entry-body">{children}</div>
      </div>
    </main>
  )
}
