import { describe, it, expect, afterEach } from 'vitest'
import { trackInputModality } from './input-modality'

let stop: (() => void) | undefined

function start() {
  const root = document.createElement('div')
  stop = trackInputModality(root)
  return root
}

// jsdom has no PointerEvent constructor with movement: a plain event carrying the fields
function pointerMove(movementX: number, movementY: number) {
  const event = new Event('pointermove', { bubbles: true })
  Object.assign(event, { movementX, movementY })
  document.dispatchEvent(event)
}

afterEach(() => {
  stop?.()
  stop = undefined
})

describe('trackInputModality — teclado ou ponteiro', () => {
  it('não diz nada antes do primeiro gesto', () => {
    const root = start()
    expect(root.dataset.input).toBeUndefined()
  })

  it('uma tecla diz "keyboard"; um clique diz "pointer"', () => {
    const root = start()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    expect(root.dataset.input).toBe('keyboard')

    document.dispatchEvent(new Event('pointerdown'))
    expect(root.dataset.input).toBe('pointer')
  })

  it.each(['Shift', 'Control', 'Alt', 'Meta'])('a tecla %s sozinha não muda nada', (key) => {
    const root = start()
    document.dispatchEvent(new Event('pointerdown'))

    document.dispatchEvent(new KeyboardEvent('keydown', { key }))

    expect(root.dataset.input).toBe('pointer')
  })

  it('o movimento sem deslocamento não é a pessoa pegando o mouse', () => {
    const root = start()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))

    pointerMove(0, 0)
    expect(root.dataset.input).toBe('keyboard')

    pointerMove(0, 3)
    expect(root.dataset.input).toBe('pointer')
  })

  it('para de ouvir quando desligado', () => {
    const root = start()
    document.dispatchEvent(new Event('pointerdown'))
    stop?.()
    stop = undefined

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))

    expect(root.dataset.input).toBe('pointer')
  })
})
