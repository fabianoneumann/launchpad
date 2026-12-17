import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAxiosError } from 'axios'
import { Loader2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { resetPassword } from '../api/auth.api'
import { ENTRY_SUBMIT_ERRORS } from '../submit-error-texts'
import { Route } from '@/app/routes/reset-password'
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

const schema = z
  .object({
    newPassword: z.string().min(8, { message: 'Mínimo de 8 caracteres' }),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'As senhas não conferem',
    path: ['confirmPassword'],
  })

type FormData = z.infer<typeof schema>

export function ResetPasswordForm() {
  const { token } = Route.useSearch()
  const [status, setStatus] = useState<'form' | 'success' | 'error'>(() =>
    !token ? 'error' : 'form',
  )
  const [submitError, setSubmitError] = useState<string | null>(null)

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const keepFocus = useFocusKeptOverSubmit(form.formState.isSubmitting)

  // A submission the validation stops is still a new submission: the sentence of the last
  // failure goes, and the fields say what is wrong.
  const clearSubmitError = () => setSubmitError(null)

  const onSubmit = async ({ newPassword }: FormData) => {
    setSubmitError(null)
    try {
      await resetPassword(token, newPassword)
      setStatus('success')
    } catch (err) {
      // Only the 400 is the answer of a link that is invalid, used or expired. Any other
      // failure (the server, the network, the limit) keeps the form and what was typed.
      if (isAxiosError(err) && err.response?.status === 400) {
        setStatus('error')
      } else {
        setSubmitError(ENTRY_SUBMIT_ERRORS.reset)
      }
    }
  }

  if (status === 'success') {
    return (
      <EntrySheet
        brand
        title="Redefinir senha"
        description="Senha redefinida com sucesso"
        state="confirmed"
      >
        <div className="flex flex-col items-start gap-6">
          <p>Sua senha foi redefinida com sucesso.</p>
          <Button variant="outline" asChild>
            <Link to="/login">Ir para o login</Link>
          </Button>
        </div>
      </EntrySheet>
    )
  }

  if (status === 'error') {
    return (
      <EntrySheet
        brand
        title="Redefinir senha"
        description="Link inválido ou expirado"
        state="invalid"
      >
        <div className="flex flex-col items-start gap-6">
          <p>Este link de recuperação é inválido ou já expirou.</p>
          <Button variant="outline" asChild>
            <Link to="/forgot-password">Solicitar novo link</Link>
          </Button>
        </div>
      </EntrySheet>
    )
  }

  return (
    <EntrySheet brand title="Redefinir senha" description="Crie uma nova senha para sua conta">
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
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nova senha</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirmar senha</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" {...field} />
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
            Redefinir senha
          </Button>
        </form>
      </Form>
    </EntrySheet>
  )
}
