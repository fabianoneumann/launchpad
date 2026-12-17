import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAxiosError } from 'axios'
import { Loader2 } from 'lucide-react'
import { useProfile } from '../hooks/useProfile'
import { useUpdateProfile } from '../hooks/useUpdateProfile'
import { useChangePassword } from '../hooks/useChangePassword'
import { PageLayout } from '@/components/layout/PageLayout'
import { SheetSurface } from '@/components/layout/SheetSurface'
import { RegionNotice } from '@/components/shared/RegionNotice'
import { RegionRetry } from '@/components/shared/RegionRetry'
import { SubmitError } from '@/components/shared/SubmitError'
import { REGION_TEXTS } from '@/lib/region-texts'
import { useReadRegion } from '@/lib/use-read-region'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { WaitBlock } from '@/components/shared/WaitBlock'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const nameSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres'),
})

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Campo obrigatório'),
    newPassword: z.string().min(6, 'Mínimo 6 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })

type NameFormData = z.infer<typeof nameSchema>
type PasswordFormData = z.infer<typeof passwordSchema>

/**
 * The wait of a column of the sheet: each label standing as text (there is no field to
 * label yet), a block with the box of a field in the place of each one, and the room of
 * the button kept. The blocks are out of the accessibility tree: the sheet says `aria-busy`.
 */
function FieldsWait({ labels }: { labels: string[] }) {
  return (
    <div className="space-y-4">
      {labels.map((label) => (
        <div key={label} className="grid gap-2">
          <Label asChild>
            <span>{label}</span>
          </Label>
          <WaitBlock aria-hidden="true" className="h-10 w-full" />
        </div>
      ))}
      <div className="h-10" />
    </div>
  )
}

export function ProfilePage() {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const profileQuery = useProfile()
  const user = profileQuery.data?.user
  // The sheet shows one thing at a time: the two forms when there is data on screen (a
  // later reading that fails does not take away what the person is typing); the wait; the
  // reading error. This reading asks only for a session: any failure is a reading error.
  const region = useReadRegion(profileQuery, titleRef, { dataFirst: true, noForbidden: true })
  const hasForms = region.state === 'data'
  const waiting = region.state === 'waiting'

  const updateProfile = useUpdateProfile()
  const changePassword = useChangePassword()
  // The sentence of a submission that failed, next to the button of its column (issue #98).
  const [nameError, setNameError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const profileForm = useForm<NameFormData>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: '' },
  })

  const passwordForm = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const { reset: resetProfileForm } = profileForm

  useEffect(() => {
    if (user) resetProfileForm({ name: user.name })
  }, [user, resetProfileForm])

  // Sending again takes the sentence of the last failure away, before the answer; so does a
  // submission the validation stops.
  const onSubmitProfile = profileForm.handleSubmit(
    (data) => {
      setNameError(null)
      updateProfile.mutate(data, {
        onError: () => setNameError(REGION_TEXTS.updateProfileError),
      })
    },
    () => setNameError(null),
  )

  const onSubmitPassword = passwordForm.handleSubmit(
    (data) => {
      setPasswordError(null)
      changePassword.mutate(
        { currentPassword: data.currentPassword, newPassword: data.newPassword },
        {
          onError: (error) => {
            // the wrong current password is of its field, and is said only under it
            if (isAxiosError(error) && error.response?.status === 401) {
              passwordForm.setError('currentPassword', { message: 'Senha atual incorreta' })
            } else {
              setPasswordError(REGION_TEXTS.changePasswordError)
            }
          },
        },
      )
    },
    () => setPasswordError(null),
  )

  return (
    <PageLayout title="Meu Perfil" titleProps={{ ref: titleRef, tabIndex: -1 }}>
      {/* one sheet, as wide as the content up to 1104 px: two equal columns from 1024 px
          up, stacked under it with a rule between the two */}
      <SheetSurface
        aria-busy={waiting ? true : undefined}
        className="grid max-w-[1104px] grid-cols-1 lg:grid-cols-2 lg:gap-x-8"
      >
        <div>
          <h2 className="section-title">Informações pessoais</h2>
          <p className="section-note mt-1">Atualize seu nome de exibição.</p>
          <div className="mt-4">
            {waiting && <FieldsWait labels={['Nome', 'Email']} />}
            {!waiting && !hasForms && (
              <RegionNotice
                text={REGION_TEXTS.readError}
                tone="danger"
                action={<RegionRetry {...region.retryProps} />}
              />
            )}
            {hasForms && (
              <Form {...profileForm}>
                <form onSubmit={onSubmitProfile} className="space-y-4" noValidate>
                  <FormField
                    control={profileForm.control}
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
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" value={user?.email ?? ''} disabled />
                  </div>
                  {nameError && <SubmitError>{nameError}</SubmitError>}
                  <Button type="submit" disabled={updateProfile.isPending}>
                    {updateProfile.isPending && (
                      <Loader2 className="mr-2 size-4 animate-spin" strokeWidth={1.5} />
                    )}
                    Salvar alterações
                  </Button>
                </form>
              </Form>
            )}
          </div>
        </div>

        <hr className="sheet-rule lg:hidden" />

        <div>
          <h2 className="section-title">Alterar senha</h2>
          <p className="section-note mt-1">Após salvar, você será redirecionado para o login.</p>
          {/* over a reading error nothing stands under this title */}
          <div className="mt-4">
            {waiting && (
              <FieldsWait labels={['Senha atual', 'Nova senha', 'Confirmar nova senha']} />
            )}
            {hasForms && (
              <Form {...passwordForm}>
                <form onSubmit={onSubmitPassword} className="space-y-4" noValidate>
                  <FormField
                    control={passwordForm.control}
                    name="currentPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Senha atual</FormLabel>
                        <FormControl>
                          <Input type="password" autoComplete="current-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={passwordForm.control}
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
                    control={passwordForm.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirmar nova senha</FormLabel>
                        <FormControl>
                          <Input type="password" autoComplete="new-password" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {passwordError && <SubmitError>{passwordError}</SubmitError>}
                  <Button type="submit" disabled={changePassword.isPending}>
                    {changePassword.isPending && (
                      <Loader2 className="mr-2 size-4 animate-spin" strokeWidth={1.5} />
                    )}
                    Alterar senha
                  </Button>
                </form>
              </Form>
            )}
          </div>
        </div>
      </SheetSurface>
    </PageLayout>
  )
}
