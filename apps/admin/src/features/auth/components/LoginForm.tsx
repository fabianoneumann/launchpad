import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { router } from '@/app/router'
import { Route } from '@/app/routes/login'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { loginAdmin } from '../api/auth.api'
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
  password: z.string().min(6, { message: 'Mínimo 6 caracteres' }),
})

type FormData = z.infer<typeof schema>

/**
 * The sentence of a login that failed and is not a 401. The 403 only comes after the right
 * password: its sentence is the one the API sends, when it is a text. The limit of attempts
 * says neither how many are left nor for how long.
 */
function submitErrorOf(err: unknown): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 403) {
      const message = (err.response.data as { message?: unknown } | null | undefined)?.message
      if (typeof message === 'string' && message.trim() !== '') return message
    }
    if (err.response?.status === 429) return ENTRY_SUBMIT_ERRORS.loginRateLimit
  }
  return ENTRY_SUBMIT_ERRORS.login
}

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { redirect: redirectTo } = Route.useSearch()

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  const keepFocus = useFocusKeptOverSubmit(form.formState.isSubmitting)

  // A submission the validation stops is still a new submission: the sentence of the last
  // failure goes, and the fields say what is wrong.
  const clearSubmitError = () => setSubmitError(null)

  const onSubmit = async ({ email, password }: FormData) => {
    setSubmitError(null)
    try {
      const { token, user } = await loginAdmin(email, password)
      useAuthStore.getState().setSession(user, token)
      if (redirectTo?.startsWith('/')) {
        router.navigate({ href: redirectTo })
      } else {
        router.navigate({ to: '/dashboard' })
      }
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        toast.error('Credenciais inválidas')
      } else {
        setSubmitError(submitErrorOf(err))
      }
    }
  }

  return (
    <EntrySheet
      brand
      title="Entrar no painel"
      description="Acesse com suas credenciais de administrador"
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
                      placeholder="admin@exemplo.com"
                      autoComplete="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Senha</FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••"
                        autoComplete="current-password"
                        className="pr-9"
                        {...field}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute top-1.5 right-1"
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? (
                        <EyeOff strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        <Eye strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </Button>
                  </div>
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
            Entrar
          </Button>
        </form>
      </Form>

      <a href="/forgot-password" className="entry-link mt-6">
        Esqueci minha senha
      </a>
    </EntrySheet>
  )
}
