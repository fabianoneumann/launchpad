import {
  useEffect,
  useRef,
  useState,
  type BaseSyntheticEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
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
import { useSheetLayout, type SheetLayout } from '../lib/sheet-layout'
import { SheetSurface, type SheetEdge } from '@/components/layout/SheetSurface'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Pair, Pairs } from '@/components/shared/Pairs'
import { RefreshNotice } from '@/components/shared/RefreshNotice'
import { RegionNotice } from '@/components/shared/RegionNotice'
import { SubmitError } from '@/components/shared/SubmitError'
import { REGION_TEXTS } from '@/lib/region-texts'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { WaitBlock } from '@/components/shared/WaitBlock'
import { useHeldWait } from '@/lib/wait-timing'
import { useFocusKeptOverSubmit } from '@/lib/submit-focus'
import { useReturnFocus } from '@/lib/return-focus'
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

const ROLE_WORD: Record<User['role'], { label: string; strong?: boolean; tone?: 'muted' }> = {
  ADMIN: { label: 'Admin', strong: true },
  MEMBER: { label: 'Member' },
  USER: { label: 'User', tone: 'muted' },
}

// Layers that take the Escape key before the sheet does: one thing closes per key press.
const LAYERS_ABOVE = '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'

// The trail goes to `/users` with no parameters, as before: the default of the route holds
// there. Only "Voltar", Esc and the return after a delete give the filters back.
const LIST_PATH: string = '/users'

/** The edge of the surface in each drawing of the sheet. */
const SHEET_EDGE: Record<SheetLayout, SheetEdge> = {
  page: 'flush',
  covered: 'right',
  docked: 'docked',
}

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

/**
 * What the region of the sheet shows, one thing at a time, in this order of precedence:
 * the record, when there is one on screen (a later reading that fails does not take it
 * away); the wait; no permission (403); not available (404, and 400 for an id that is not
 * one); a reading error (anything else: 500, the network).
 */
type SheetState = 'record' | 'waiting' | 'forbidden' | 'unavailable' | 'readError'

function sheetStateOf(hasRecord: boolean, waiting: boolean, error: unknown): SheetState {
  if (hasRecord) return 'record'
  if (waiting) return 'waiting'
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status === 403) return 'forbidden'
  if (status === 404 || status === 400) return 'unavailable'
  return 'readError'
}

/** The bar that waits in the place of a text, in a box as high as the line it replaces. */
function WaitBar({ as: Tag = 'div', className }: { as?: 'div' | 'span'; className?: string }) {
  return (
    <Tag aria-hidden="true" className={cn('user-sheet-wait', className)}>
      <WaitBlock className="h-3 w-[60%]" />
    </Tag>
  )
}

/** The user sheet: the surface that shows `/users/$id`. A region, never a dialog. */
export function UserDetailPage() {
  const { id } = Route.useParams()
  const [isEditing, setIsEditing] = useState(false)
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedRole, setSelectedRole] = useState<User['role'] | ''>('')
  // The sentences of a submission that failed, next to its button (issue #98): the edit,
  // "Alterar Perfil" and the delete.
  const [editError, setEditError] = useState<string | null>(null)
  const [roleError, setRoleError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  // The reading "Tentar de novo" asked for: while it does not answer, the region waits.
  const [retryAsked, setRetryAsked] = useState(false)
  // The retry button had the focus when it was pressed: it is owed the focus back if the
  // reading fails again.
  const retryHadFocus = useRef(false)

  const discarding = useRef(false)

  const { data, error, isPending, fetchStatus, refetch } = useUser(id)
  const user = data?.user
  // The failure the region is showing. A reading the client makes again by itself (the
  // window back in focus, an invalidation) starts over when there is no record, and the
  // query forgets its error meanwhile: the sentence on screen stays until an answer comes.
  const [lastError, setLastError] = useState<unknown>(null)
  if (error && error !== lastError) setLastError(error)
  const failure = error ?? lastError
  // The first reading (held with no network too) and the one "Tentar de novo" asked for
  // wait; a reading made again with a sentence on screen does not.
  // The wait shows only when the answer is late, and then stays the minimum time.
  const retrying = retryAsked && fetchStatus !== 'idle'
  const waiting = useHeldWait(retrying || (isPending && !failure))
  const state = sheetStateOf(!!user, waiting, failure)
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

  // The focus of the keyboard is not lost (issue #98): "Editar" takes it to the first field,
  // and "Cancelar" and the save that works give it back to "Editar". The button that had it
  // leaves the tree, so the focus is owed until the other side is drawn; it is given only
  // if nobody took it meanwhile.
  const editRef = useRef<HTMLButtonElement>(null)
  const editFocusOwed = useRef<'field' | 'edit' | null>(null)
  const { setFocus } = form
  useEffect(() => {
    const owed = editFocusOwed.current
    if (!owed) return
    editFocusOwed.current = null
    const active = document.activeElement
    if (active && active !== document.body) return
    if (owed === 'field' && isEditing) setFocus('name')
    if (owed === 'edit' && !isEditing) editRef.current?.focus()
  }, [isEditing, setFocus])

  function openEdit() {
    setEditError(null)
    editFocusOwed.current = 'field'
    setIsEditing(true)
  }

  // The submit button is disabled while the edit is sent, and the browser drops the focus
  // on the page: when the sending fails, the focus goes back to it.
  const keepFocus = useFocusKeptOverSubmit(updateUser.isPending)

  // a handler, and not the result of `handleSubmit` built during the render: the success
  // writes the focus owed (a ref)
  const onSubmit = (event?: BaseSyntheticEvent) =>
    form.handleSubmit(
      (data) => {
        // sending again takes the sentence of the last failure away, before the answer
        setEditError(null)
        updateUser.mutate(data, {
          onSuccess: () => {
            editFocusOwed.current = 'edit'
            setIsEditing(false)
          },
          onError: (error) => {
            // the 409 is of the e-mail field, and is said only under it
            if (isAxiosError(error) && error.response?.status === 409) {
              form.setError('email', { message: 'Este email já está em uso' })
            } else {
              setEditError(REGION_TEXTS.updateUserError)
            }
          },
        })
      },
      // a submission the validation stops is a new one too: the fields say what is wrong
      () => setEditError(null),
    )(event)

  function closeEdit() {
    setEditError(null)
    editFocusOwed.current = 'edit'
    setIsEditing(false)
  }

  // "Alterar Perfil" opens its dialog by state, with no trigger of the dialog: on closing,
  // whatever the way (confirm, cancel, Esc), the focus goes back to it (issue #98).
  const roleReturnFocus = useReturnFocus()

  function retry() {
    // The button leaves the tree while the region waits: the focus goes to the title of
    // the sheet, so it does not fall on the body. With the record on screen the region does
    // not wait, and the button of the line keeps the focus.
    retryHadFocus.current = !user && document.activeElement === retryRef.current
    if (retryHadFocus.current) titleRef.current?.focus()
    setRetryAsked(true)
    void refetch().finally(() => setRetryAsked(false))
  }

  // The retry failed again: the button is back, and takes the focus it had, unless the
  // focus has gone elsewhere meanwhile. When the retry works, the focus stays on the title.
  // The record stays when a reading made again fails (issue #98), and a line says so under
  // the head; not while the record is being deleted, when the sheet is on its way out.
  const refreshFailed = state === 'record' && !!error && !deleting
  const showRetry = state === 'readError' || refreshFailed
  useEffect(() => {
    if (waiting || !retryHadFocus.current) return
    retryHadFocus.current = false
    if (showRetry && document.activeElement === titleRef.current) retryRef.current?.focus()
  }, [waiting, showRetry])

  // The button also leaves when a reading the client made by itself brings another state
  // (the record, a 403, a 404). If the focus was on it, it goes to the title, not the body.
  const retryFocused = useRef(false)
  useEffect(() => {
    if (showRetry || !retryFocused.current) return
    retryFocused.current = false
    if (!document.activeElement || document.activeElement === document.body) {
      titleRef.current?.focus()
    }
  }, [showRetry])

  const roleWord = user ? ROLE_WORD[user.role] : undefined
  // The drawing of the sheet, by window width: the edge of the surface and, under
  // 1024 px, each label above its value.
  const layout = useSheetLayout()
  const stacked = layout === 'page'
  const isWaiting = state === 'waiting'
  // With no name to show, the title and the trail say "Usuário"; while waiting, a bar.
  const shownName = user?.name ?? REGION_TEXTS.userTitle
  /** The value of a pair: a bar while the reading does not answer. */
  const value = (content: ReactNode) => (isWaiting ? <WaitBar /> : content)
  // "Informações" and "Datas" stand with the record, while waiting and over a reading
  // error; with no permission and with nobody to show, only the sentence.
  const sectionsStand = state === 'record' || isWaiting || state === 'readError'

  return (
    <SheetSurface
      as="section"
      role="region"
      aria-label="Ficha do usuário"
      aria-busy={isWaiting ? true : undefined}
      edge={SHEET_EDGE[layout]}
      className="user-sheet"
    >
      <nav className="user-sheet-crumbs">
        <Link to={LIST_PATH}>Usuários</Link>
        <ChevronRight aria-hidden="true" className="size-4 self-center" strokeWidth={1.5} />
        {isWaiting ? <WaitBar as="span" /> : <span>{shownName}</span>}
      </nav>

      <div className="user-sheet-head">
        {/* one element in every state: the focus goes to it when the sheet opens, and stays */}
        <h1
          ref={titleRef}
          tabIndex={-1}
          aria-label={isWaiting ? REGION_TEXTS.userTitle : undefined}
          className={cn('user-sheet-title', isWaiting && 'user-sheet-title-wait')}
        >
          {isWaiting ? <WaitBar as="span" /> : shownName}
        </h1>
        <Button asChild variant="outline" size="sm">
          <Link
            to="/users"
            search={backTo}
            onClick={(event) => {
              // The focus target is kept only when the list is shown again in this tab.
              if (!opensElsewhere(event)) setReturnFocus({ kind: 'row', userId: id })
            }}
          >
            Voltar
          </Link>
        </Button>
      </div>

      {refreshFailed && (
        <RefreshNotice
          className="user-sheet-state"
          retryProps={{
            ref: retryRef,
            onClick: retry,
            onFocus: () => (retryFocused.current = true),
            onBlur: () => (retryFocused.current = false),
          }}
        />
      )}

      {(state === 'forbidden' || state === 'unavailable') && (
        <div className="user-sheet-state">
          <RegionNotice
            text={state === 'forbidden' ? REGION_TEXTS.forbidden : REGION_TEXTS.userUnavailable}
          />
        </div>
      )}

      {sectionsStand && (
        <>
          <div className="user-sheet-section-head">
            <p className="section-title">Informações</p>
            {/* without a record (waiting, reading error) the three buttons keep their room,
                drawn by themselves and not seen: nothing under them moves when they come,
                whatever the letter and the labels are */}
            {state !== 'record' && (
              <div className="user-sheet-actions user-sheet-actions-kept" aria-hidden="true" inert>
                <Button type="button" variant="outline" size="sm" tabIndex={-1}>
                  Editar
                </Button>
                <Button type="button" variant="outline" size="sm" tabIndex={-1}>
                  Alterar Perfil
                </Button>
                <Button type="button" variant="outline-danger" size="sm" tabIndex={-1}>
                  Excluir
                </Button>
              </div>
            )}
            {!isEditing && user && !user.deleted_at && (
              <div className="user-sheet-actions">
                <Button
                  ref={editRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={deleting}
                  onClick={openEdit}
                >
                  Editar
                </Button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelf || deleting}
                        onClick={() => {
                          setSelectedRole(user.role)
                          setRoleError(null)
                          setRoleDialogOpen(true)
                        }}
                      >
                        Alterar Perfil
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isSelf
                      ? 'Você não pode alterar o perfil da sua própria conta'
                      : 'Alterar perfil'}
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex">
                      <Button
                        type="button"
                        variant="outline-danger"
                        size="sm"
                        disabled={isSelf || deleting}
                        onClick={() => {
                          setDeleteError(null)
                          setDeleteDialogOpen(true)
                        }}
                      >
                        Excluir
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isSelf ? 'Você não pode excluir sua própria conta' : 'Excluir usuário'}
                  </TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>

          {state === 'readError' ? (
            // in the place of the five pairs, with their height: "Datas" stays where it is
            <div className="user-sheet-pairs-place">
              <RegionNotice
                text={REGION_TEXTS.readError}
                tone="danger"
                action={
                  <Button
                    ref={retryRef}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={retry}
                    onFocus={() => (retryFocused.current = true)}
                    onBlur={() => (retryFocused.current = false)}
                  >
                    {REGION_TEXTS.retry}
                  </Button>
                }
              />
            </div>
          ) : isEditing ? (
            <Form {...form}>
              <form
                onSubmit={onSubmit}
                onSubmitCapture={keepFocus.onSubmitCapture}
                className="space-y-4"
                noValidate
              >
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
                {editError && <SubmitError>{editError}</SubmitError>}
                <div className="flex gap-2">
                  <Button type="submit" disabled={updateUser.isPending}>
                    {updateUser.isPending && (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    )}
                    Salvar
                  </Button>
                  <Button type="button" variant="outline" onClick={closeEdit}>
                    Cancelar
                  </Button>
                </div>
              </form>
            </Form>
          ) : (
            <Pairs stacked={stacked}>
              <Pair label="ID" num>
                {value(user?.id)}
              </Pair>
              <Pair label="Nome">{value(user?.name)}</Pair>
              <Pair label="Email">{value(user && breakableEmail(user.email))}</Pair>
              <Pair label="Perfil" strong={roleWord?.strong} tone={roleWord?.tone}>
                {value(roleWord?.label)}
              </Pair>
              <Pair label="Status" tone={user?.deleted_at ? 'danger' : undefined}>
                {value(user && (user.deleted_at ? 'Deletado' : 'Ativo'))}
              </Pair>
            </Pairs>
          )}

          <hr className="sheet-rule" />

          <div className="user-sheet-section-head">
            <p className="section-title">Datas</p>
          </div>
          {/* over a reading error nothing stands under "Datas": no sentence, no pair, no "—" */}
          {state !== 'readError' && (
            <Pairs stacked={stacked}>
              <Pair label="Criado em" num>
                {value(formatDate(user?.created_at ?? null))}
              </Pair>
              <Pair label="Atualizado em" num>
                {value(formatDate(user?.updated_at ?? null))}
              </Pair>
              <Pair label="Validado em" num>
                {value(formatDate(user?.validated_at ?? null))}
              </Pair>
              <Pair label="Excluído em" num>
                {value(formatDate(user?.deleted_at ?? null))}
              </Pair>
            </Pairs>
          )}
        </>
      )}

      <Dialog
        open={roleDialogOpen}
        onOpenChange={(open) => {
          // with the change running the dialog stays: its answer is said in it (issue #98)
          // the sentence stays while the dialog fades out: "Alterar Perfil" clears it on opening
          if (!open && changeRole.isPending) return
          setRoleDialogOpen(open)
        }}
      >
        <DialogContent
          closeDisabled={changeRole.isPending}
          onOpenAutoFocus={roleReturnFocus.onOpenAutoFocus}
          onCloseAutoFocus={roleReturnFocus.onCloseAutoFocus}
        >
          <DialogHeader>
            <DialogTitle>Alterar Perfil</DialogTitle>
            <DialogDescription>
              Selecione o novo perfil de acesso para este usuário.
            </DialogDescription>
          </DialogHeader>
          <Select value={selectedRole} onValueChange={(v) => setSelectedRole(v as User['role'])}>
            <SelectTrigger aria-label="Perfil">
              <SelectValue placeholder="Selecione um perfil" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ADMIN">Admin</SelectItem>
              <SelectItem value="MEMBER">Member</SelectItem>
              <SelectItem value="USER">User</SelectItem>
            </SelectContent>
          </Select>
          {roleError && <SubmitError>{roleError}</SubmitError>}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={changeRole.isPending}
              onClick={() => setRoleDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              disabled={!selectedRole || changeRole.isPending}
              onClick={() => {
                if (selectedRole) {
                  setRoleError(null)
                  changeRole.mutate(selectedRole as User['role'], {
                    onSuccess: () => setRoleDialogOpen(false),
                    onError: () => setRoleError(REGION_TEXTS.changeRoleError),
                  })
                }
              }}
            >
              {changeRole.isPending && (
                <Loader2 className="size-4 animate-spin mr-2" strokeWidth={1.5} />
              )}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteDialogOpen}
        // the sentence stays while the dialog fades out: "Excluir" clears it on opening
        onOpenChange={setDeleteDialogOpen}
        title="Excluir usuário"
        description={`Tem certeza que deseja excluir ${user?.name ?? 'este usuário'}?`}
        confirmLabel="Excluir"
        variant="destructive"
        isPending={deleteUser.isPending}
        error={deleteError}
        onConfirm={() => {
          setDeleteError(null)
          deleteUser.mutate(id, {
            onSuccess: () => {
              setDeleteDialogOpen(false)
              setReturnFocus({ kind: 'title' })
              // Nothing to ask about an edit left open on a person who no longer exists.
              router.navigate({ to: '/users', search: backTo, ignoreBlocker: true })
            },
            onError: () => setDeleteError(REGION_TEXTS.deleteUserError),
          })
        }}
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
    </SheetSurface>
  )
}
