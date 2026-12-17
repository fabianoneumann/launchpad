import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { render, screen } from '@testing-library/react'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from './form'
import { Input } from './input'

function NameField() {
  const form = useForm<{ name: string }>({ defaultValues: { name: '' } })
  const { setError } = form
  useEffect(() => {
    setError('name', { message: 'Campo obrigatório' })
  }, [setError])
  return (
    <Form {...form}>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nome</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </Form>
  )
}

// Decision 3 of issue #98: in a field with an error only the outline and the message under
// it take the danger colour; the label keeps its own.
test('no campo com erro, o rótulo fica na cor de sempre; o contorno e a mensagem, em perigo', async () => {
  const { container } = render(<NameField />)

  expect(await screen.findByText('Campo obrigatório')).toHaveClass('text-destructive')
  const label = container.querySelector('label')!
  expect(label).toHaveTextContent('Nome')
  expect(label).toHaveClass('text-muted-foreground')
  expect(label).not.toHaveClass('text-destructive')
  expect(screen.getByRole('textbox', { name: 'Nome' })).toHaveAttribute('aria-invalid', 'true')
})
