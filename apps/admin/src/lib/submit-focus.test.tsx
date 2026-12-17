import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { useFocusKeptOverSubmit } from './submit-focus'

function Harness({ leave = false }: { leave?: boolean }) {
  const [submitting, setSubmitting] = useState(false)
  const [gone, setGone] = useState(false)
  const keepFocus = useFocusKeptOverSubmit(submitting)
  const finish = () => {
    if (leave) setGone(true)
    setSubmitting(false)
  }

  if (gone) return <p>enviado</p>
  return (
    <>
      {/* stands for the answer of the server: a click fired by the test moves no focus */}
      <span data-testid="resposta" onClick={finish} />
      <form
        {...keepFocus}
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitting(true)
        }}
      >
        <input aria-label="campo" />
        <button type="submit" disabled={submitting}>
          Enviar
        </button>
      </form>
    </>
  )
}

// jsdom keeps the focus on a button that becomes disabled; the browser does not. This is
// what the browser does: the focus falls on the page.
function dropFocus() {
  const field = screen.getByLabelText('campo')
  field.focus()
  field.blur()
  expect(document.activeElement).toBe(document.body)
}

const finish = () => fireEvent.click(screen.getByTestId('resposta'))

function submitFrom(element: HTMLElement) {
  element.focus()
  fireEvent.submit(element.closest('form')!)
}

describe('useFocusKeptOverSubmit', () => {
  it('devolve o foco ao botão que o tinha, quando o envio termina e o foco caiu na página', () => {
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Enviar' })
    submitFrom(button)
    expect(button).toBeDisabled()
    dropFocus()

    finish()
    expect(button).toBeEnabled()
    expect(document.activeElement).toBe(button)
  })

  it('não mexe no foco que não caiu: o envio pelo Enter num campo deixa o foco no campo', () => {
    render(<Harness />)
    const field = screen.getByLabelText('campo')
    submitFrom(field)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    finish()
    expect(focus).not.toHaveBeenCalled()
    focus.mockRestore()
    expect(document.activeElement).toBe(field)
  })

  it('não tira o foco de onde alguém o pôs enquanto o envio corria', () => {
    render(<Harness />)
    const button = screen.getByRole('button', { name: 'Enviar' })
    const field = screen.getByLabelText('campo')
    submitFrom(button)
    dropFocus()
    field.focus()

    finish()
    expect(document.activeElement).toBe(field)
  })

  it('não procura o botão de um formulário que saiu da tela', () => {
    render(<Harness leave />)
    const button = screen.getByRole('button', { name: 'Enviar' })
    submitFrom(button)
    dropFocus()

    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    finish()
    expect(screen.getByText('enviado')).toBeInTheDocument()
    expect(focus).not.toHaveBeenCalled()
    focus.mockRestore()
    expect(document.activeElement).toBe(document.body)
  })
})
