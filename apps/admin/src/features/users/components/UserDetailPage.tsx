import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAxiosError } from 'axios'
import { ChevronRight, Loader2 } from 'lucide-react'
import { Link, useBlocker } from '@tanstack/react-router'
import { Route } from '@/app/routes/_layout/users/$id'
import { router } from '@/app/router'
import { useAuthStore } from '@/features/auth/store/auth-store'
import type { User } from '../types'
import { useUser } from '../hooks/useUser'
import { useUpdateUser } from '../hooks/useUpdateUser'
import { useChangeUserRole } from '../hooks/useChangeUserRole'
import { useDeleteUser } from '../hooks/useDeleteUser'
import {
  returnDestination,
  setReturnFocus,
  takeReturnFocus,
  useListMemory,
} from '../lib/list-memory'
import { breakableEmail } from '../lib/breakable-email'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const editSchema = z.object({
  name: z.string().min(1, 'Campo obrigatório'),
  email: z.email('Email inválido'),
})

type EditFormData = z.infer<typeof editSchema>

const ROLE_WORD: Record<User['role'], { label: string; className?: string }> = {
  ADMIN: { label: 'Admin', className: 'user-sheet-strong' },
  MEMBER: { label: 'Member' },
  USER: { label: 'User', className: 'user-sheet-muted' },
}

// Layers that take the Escape key before the sheet does: one thing closes per key press.
const LAYERS_ABOVE = '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'

// The trail goes to `/users` with no parameters, as before: the default of the route holds
// there. Only "Voltar", Esc and the return after a delete give the filters back.
const LIST_PATH: string = '/users'

/** Whether the key was typed with the cursor in a text field (an input, a textarea). */
function typedInTextField(event: KeyboardEvent) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLTextAreaElement || target.isContentEditable) return true
  return target instanceof HTMLInputElement && !NOT_TEXT_INPUTS.includes(target.type)
}

const NOT_TEXT_INPUTS = [
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]

/** A click that leaves this tab where it is (new tab, new window, download). */
function opensElsewhere(event: MouseEvent) {
  return event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
}

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The user sheet: the surface that shows `/users/$id`. A region, never a dialog. */
export function UserDetailPage() {
  const { id } = Route.useParams()
  const [isEditing, setIsEditing] = useState(false)
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedRole, setSelectedRole] = useState<User['role'] | ''>('')
  const titleRef = useRef<HTMLHeadingElement>(null)

  const discarding = useRef(false)

  const { data } = useUser(id)
  const user = data?.user
  const currentUser = useAuthStore((s) => s.user)
  const isSelf = currentUser?.id === user?.id

  const updateUser = useUpdateUser(id)
  const changeRole = useChangeUserRole(id)
  const deleteUser = useDeleteUser()
  // While the delete runs, and after it until the sheet leaves, nothing starts on this person.
  const deleting = deleteUser.isPending || deleteUser.isSuccess

  // Where "Voltar", Esc and the return after a delete go: the list as the person left it.
  const backTo = returnDestination(useListMemory())

  const form = useForm<EditFormData>({
    resolver: zodResolver(editSchema),
    defaultValues: { name: '', email: '' },
  })

  const { reset, getValues } = form

  // Leaving the sheet with an edit that changed something asks first. Every way out goes
  // through the router (the eye of another person, "Voltar", the trail, the menu, the
  // back button), so it is the router that holds the exit. With nothing changed, it goes.
  const discard = useBlocker({
    shouldBlockFn: () => {
      if (!isEditing || !user) return false
      // The session is over (signed out, expired): the way to the login is not held.
      if (!useAuthStore.getState().isAuthenticated) return false
      const typed = getValues()
      return typed.name !== user.name || typed.email !== user.email
    },
    withResolver: true,
    enableBeforeUnload: false,
  })

  useEffect(() => {
    if (user) reset({ name: user.name, email: user.email })
  }, [user, reset])

  useEffect(() => {
    if (discard.status === 'blocked') discarding.current = false
  }, [discard.status])

  // Opening (by the eye, by the URL or switching person) puts the focus on the title.
  useEffect(() => {
    titleRef.current?.focus()
  }, [id])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // A key another layer already consumed does not close the sheet.
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // What was typed is not lost by one key: with the edit open, Esc does nothing here.
      if (isEditing) return
      // Nor with the cursor in a text field, the search of the live list included: there
      // the key belongs to the field.
      if (typedInTextField(event)) return
      if (document.querySelector(LAYERS_ABOVE)) return
      setReturnFocus({ kind: 'row', userId: id })
      router.navigate({ to: '/users', search: backTo })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [id, isEditing, backTo])

  const onSubmit = form.handleSubmit((data) => {
    updateUser.mutate(data, {
      onSuccess: () => setIsEditing(false),
      onError: (error) => {
        if (isAxiosError(error) && error.response?.status === 409) {
          form.setError('email', { message: 'Este email já está em uso' })
        }
      },
    })
  })

  const roleWord = user ? ROLE_WORD[user.role] : undefined

  return (
    <section role="region" aria-label="Ficha do usuário" className="user-sheet">
      <nav className="user-sheet-crumbs">
        <Link to={LIST_PATH}>Usuários</Link>
        <ChevronRight aria-hidden="true" className="h-3 w-3 self-center" />
        <span>{user?.name ?? '...'}</span>
      </nav>

      <div className="user-sheet-head">
        <h1 ref={titleRef} tabIndex={-1} className="user-sheet-title">
          {user?.name ?? '...'}
        </h1>
        <Link
          to="/users"
          search={backTo}
          className="user-sheet-btn"
          onClick={(event) => {
            // The focus target is kept only when the list is shown again in this tab.
            if (!opensElsewhere(event)) setReturnFocus({ kind: 'row', userId: id })
          }}
        >
          Voltar
        </Link>
      </div>

      <div className="user-sheet-section-head">
        <p className="user-sheet-section-title">Informações</p>
        {!isEditing && !user?.deleted_at && user && (
          <div className="user-sheet-actions">
            <button
              type="button"
              className="user-sheet-btn"
              disabled={deleting}
              onClick={() => setIsEditing(true)}
            >
              Editar
            </button>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <button
                    type="button"
                    className="user-sheet-btn"
                    disabled={isSelf || deleting}
                    onClick={() => {
                      setSelectedRole(user.role)
                      setRoleDialogOpen(true)
                    }}
                  >
                    Alterar Perfil
                  </button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {isSelf ? 'Você não pode alterar o perfil da sua própria conta' : 'Alterar perfil'}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <button
                    type="button"
                    className="user-sheet-btn"
                    data-danger=""
                    disabled={isSelf || deleting}
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    Excluir
                  </button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {isSelf ? 'Você não pode excluir sua própria conta' : 'Excluir usuário'}
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>

      {isEditing ? (
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={updateUser.isPending}>
                {updateUser.isPending && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                Salvar
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </Form>
      ) : (
        <dl className="user-sheet-pairs">
          <dt>ID</dt>
          <dd className="user-sheet-num">{user?.id}</dd>
          <dt>Nome</dt>
          <dd>{user?.name}</dd>
          <dt>Email</dt>
          <dd>{user && breakableEmail(user.email)}</dd>
          <dt>Perfil</dt>
          <dd className={roleWord?.className}>{roleWord?.label}</dd>
          <dt>Status</dt>
          <dd className={user?.deleted_at ? 'user-sheet-danger' : undefined}>
            {user && (user.deleted_at ? 'Deletado' : 'Ativo')}
          </dd>
        </dl>
      )}

      <hr className="user-sheet-rule" />

      <div className="user-sheet-section-head">
        <p className="user-sheet-section-title">Datas</p>
      </div>
      <dl className="user-sheet-pairs user-sheet-num">
        <dt>Criado em</dt>
        <dd>{formatDate(user?.created_at ?? null)}</dd>
        <dt>Atualizado em</dt>
        <dd>{formatDate(user?.updated_at ?? null)}</dd>
        <dt>Validado em</dt>
        <dd>{formatDate(user?.validated_at ?? null)}</dd>
        <dt>Excluído em</dt>
        <dd>{formatDate(user?.deleted_at ?? null)}</dd>
      </dl>

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar Perfil</DialogTitle>
            <DialogDescription>
              Selecione o novo perfil de acesso para este usuário.
            </DialogDescription>
          </DialogHeader>
          <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as User['role'])}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione um perfil" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ADMIN">Admin</SelectItem>
              <SelectItem value="MEMBER">Member</SelectItem>
              <SelectItem value="USER">User</SelectItem>
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!selectedRole || changeRole.isPending}
              onClick={() => {
                if (selectedRole) {
                  changeRole.mutate(selectedRole as User['role'], {
                    onSuccess: () => setRoleDialogOpen(false),
                  })
                }
              }}
            >
              {changeRole.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Excluir usuário"
        description={`Tem certeza que deseja excluir ${user?.name ?? 'este usuário'}?`}
        confirmLabel="Excluir"
        variant="destructive"
        isPending={deleteUser.isPending}
        onConfirm={() =>
          deleteUser.mutate(id, {
            onSuccess: () => {
              setReturnFocus({ kind: 'title' })
              // Nothing to ask about an edit left open on a person who no longer exists.
              router.navigate({ to: '/users', search: backTo, ignoreBlocker: true })
            },
          })
        }
      />

      <ConfirmDialog
        open={discard.status === 'blocked'}
        onOpenChange={(open) => {
          // "Descartar" closes the dialog too: only giving the exit up comes through here.
          if (open || discarding.current) return
          // The focus target the exit had set is not kept for a later one.
          takeReturnFocus()
          discard.reset?.()
        }}
        title="Descartar as alterações?"
        description={`O que você mudou em ${user?.name ?? 'este usuário'} ainda não foi salvo.`}
        confirmLabel="Descartar"
        cancelLabel="Continuar editando"
        variant="destructive"
        onConfirm={() => {
          discarding.current = true
          discard.proceed?.()
        }}
      />
    </section>
  )
}
