/**
 * Says on `<html data-input>` whether the person is driving the panel by the keyboard or
 * by the pointer. One rule of the skin needs it: the open list of a select moves the focus
 * to the option under the pointer by script, which the browser cannot tell from a focus
 * moved by the keyboard, and the focus ring belongs only to the second.
 */
export function trackInputModality(root: HTMLElement = document.documentElement) {
  const set = (value: 'keyboard' | 'pointer') => {
    if (root.dataset.input !== value) root.dataset.input = value
  }
  const onKey = (event: KeyboardEvent) => {
    // a modifier alone moves nothing
    if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt') return
    if (event.key === 'Meta') return
    set('keyboard')
  }
  const onPointer = () => set('pointer')

  document.addEventListener('keydown', onKey, true)
  document.addEventListener('pointerdown', onPointer, true)
  document.addEventListener('pointermove', onPointer, true)

  return () => {
    document.removeEventListener('keydown', onKey, true)
    document.removeEventListener('pointerdown', onPointer, true)
    document.removeEventListener('pointermove', onPointer, true)
  }
}
