import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { forgotPassword } from '../api/auth.api'
import { ENTRY_SUBMIT_ERRORS } from '../submit-error-texts'
import { EntrySheet } from '@/components/layout/EntrySheet'
import { SubmitError } from '@/components/shared/SubmitError'
import { useFocusKeptOverSubmit } from '@/lib/submit-focus'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const schema = z.object({
  email: z.email({ message: 'E-mail inválido' }),
})

type FormData = z.infer<typeof schema>

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  })

  const keepFocus = useFocusKeptOverSubmit(form.formState.isSubmitting)

  // A submission the validation stops is still a new submission: the sentence of the last
  // failure goes, and the fields say what is wrong.
  const clearSubmitError = () => setSubmitError(null)

  const onSubmit = async ({ email }: FormData) => {
    setSubmitError(null)
    try {
      await forgotPassword(email)
      setSubmitted(true)
    } catch {
      // The same sentence whatever the e-mail and whatever the status: it says only that
      // the call failed, never whether an account exists.
      setSubmitError(ENTRY_SUBMIT_ERRORS.forgot)
    }
  }

  if (submitted) {
    return (
      <EntrySheet
        brand
        title="Recuperar senha"
        description="Instruções enviadas com sucesso"
        state="confirmed"
      >
        <div className="flex flex-col items-start gap-6">
          <p>
            Se o e-mail informado estiver cadastrado, você receberá as instruções para redefinir sua
            senha.
          </p>
          <Button variant="outline" asChild>
            <Link to="/login">Voltar ao login</Link>
          </Button>
        </div>
      </EntrySheet>
    )
  }

  return (
    <EntrySheet
      brand
      title="Recuperar senha"
      description="Informe seu e-mail para receber as instruções"
    >
      <Form {...form}>
        <form
          {...keepFocus}
          onSubmit={form.handleSubmit(onSubmit, clearSubmitError)}
          className="flex flex-col"
          noValidate
        >
          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="seu@email.com"
                      autoComplete="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {submitError && <SubmitError>{submitError}</SubmitError>}
          </div>

          <Button
            type="submit"
            className={submitError ? 'mt-4 w-full' : 'mt-6 w-full'}
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting && (
              <Loader2 className="animate-spin" strokeWidth={1.5} aria-hidden="true" />
            )}
            Enviar instruções
          </Button>

          <Link to="/login" className="entry-link mt-6">
            Voltar ao login
          </Link>
        </form>
      </Form>
    </EntrySheet>
  )
}
