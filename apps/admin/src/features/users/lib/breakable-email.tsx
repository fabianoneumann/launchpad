import { Fragment, type ReactNode } from 'react'

/**
 * An e-mail with a break opportunity after the `@` and after each dot, so a long address
 * wraps between its parts and not in the middle of a word. The text itself does not
 * change: `<wbr>` adds no character, so copying and searching see the same address.
 */
export function breakableEmail(email: string): ReactNode {
  const parts = email.split(/(?<=[@.])/)
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ))
}
