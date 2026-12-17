import { useEffect, useMemo, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { Eye, Trash2 } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { Link } from '@tanstack/react-router'
import { router } from '@/app/router'
import { useUIPreferencesStore } from '@/lib/stores/ui-preferences-store'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { useUsers } from '../hooks/useUsers'
import { useDeleteUser } from '../hooks/useDeleteUser'
import type { User } from '../types'
import {
  peekDeletion,
  returnDestination,
  setReturnFocus,
  takeDeletion,
  takeReturnFocus,
  type UsersListState,
} from '../lib/list-memory'
import { listAccessFor, OUT_OF_TREE, type SheetLayout } from '../lib/sheet-layout'
import { breakableEmail } from '../lib/breakable-email'
import { CreateUserDialog } from './CreateUserDialog'
import { PageLayout } from '@/components/layout/PageLayout'
import { DataTable } from '@/components/shared/DataTable/DataTable'
import { RoleBadge } from '@/components/shared/RoleBadge'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { ValidatedWord } from '@/components/shared/ValidatedWord'
import { useHeldWait } from '@/lib/wait-timing'
import { RefreshNotice } from '@/components/shared/RefreshNotice'
import { RegionRetry } from '@/components/shared/RegionRetry'
import { REGION_TEXTS } from '@/lib/region-texts'
import type { RegionMessage } from '@/components/shared/RegionMessageRow'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SearchField } from '@/components/shared/SearchField'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const COLUMN_CLASS: Record<string, string> = {
  view: 'users-col-eye',
  name: 'users-col-name',
  email: 'users-col-email',
  role: 'users-col-role',
  validated: 'users-col-validated',
  status: 'users-col-status',
  created_at: 'users-col-created',
  actions: 'users-col-actions',
}

// Under 1024 px the row regroups its cells, and these four show as a pair: the name of
// the column, drawn by CSS from this attribute, and the value.
const COLUMN_LABEL: Record<string, string> = {
  role: 'Perfil',
  validated: 'Validado',
  status: 'Status',
  created_at: 'Criado em',
}

interface UsersListProps {
  state: UsersListState
  /** `replace` asks `/users` to swap the history entry instead of adding one. */
  onStateChange: (next: UsersListState, options?: { replace?: boolean }) => void
  /** Present when the list is drawn under or beside the user sheet (`/users/$id`). */
  sheet?: { openUserId: string; layout: SheetLayout }
}

export function UsersList({ state, onStateChange, sheet }: UsersListProps) {
  const { page, perPage, role, search, status } = state
  const {
    data,
    error,
    isLoading,
    isPending,
    isError,
    isFetching,
    fetchStatus,
    dataUpdatedAt,
    errorUpdatedAt,
    refetch,
  } = useUsers({ page, perPage, role, search, status })
  const deleteUser = useDeleteUser()
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  // The name outlives the target, so the sentence does not change while the dialog closes.
  const [deleteName, setDeleteName] = useState('')
  // The sentence of a delete that failed, said inside the confirmation (issue #98).
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const currentUser = useAuthStore((s) => s.user)
  const rootRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  // The reading "Tentar de novo" asked for, by the state it was asked in: while it does
  // not answer the region waits, even with rows of an older reading in the cache.
  const listKey = JSON.stringify([page, perPage, role, search, status])
  const [retryOf, setRetryOf] = useState<string | null>(null)
  // The retry button had the focus when it was pressed: it is owed the focus back if the
  // reading fails again.
  const retryHadFocus = useRef(false)

  const underSheet = sheet !== undefined
  const access = sheet ? listAccessFor(sheet.layout) : undefined
  const controlsOut = access?.controlsHidden ? OUT_OF_TREE : undefined

  // Back from the sheet: the focus returns to the eye of the person who was open, or to
  // the title when that row is not on the page shown (or the reading failed).
  useEffect(() => {
    if (underSheet || isLoading) return
    const target = takeReturnFocus()
    if (!target) return
    const eye =
      target.kind === 'row' && !isError
        ? [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-user-eye]') ?? [])].find(
            (el) => el.dataset.userEye === target.userId,
          )
        : undefined
    ;(eye ?? titleRef.current)?.focus()
  }, [underSheet, isLoading, isError, data])

  // After a delete, the first reading made after it that answers settles the page: when
  // the page shown no longer exists the list goes to the last one, and to page 1 when
  // nothing is left (issue #76). Data read before the delete does not count: the delete
  // invalidates it, so it is still being read again here.
  const openUserId = sheet?.openUserId
  useEffect(() => {
    const pending = peekDeletion()
    if (!pending || isFetching) return
    // The reading after the delete failed: the mark ends here, so it does not settle the
    // page of some later reading that has nothing to do with the delete.
    if (isError && errorUpdatedAt >= pending.at) {
      if (openUserId !== pending.userId) takeDeletion()
      return
    }
    if (!data || dataUpdatedAt < pending.at) return
    // The sheet of the deleted person is on its way to `/users`: the list there answers.
    if (openUserId === pending.userId) return
    takeDeletion()
    const lastPage = Math.max(1, Math.ceil(data.total / perPage))
    if (page > lastPage) {
      onStateChange({ page: lastPage, perPage, role, search, status }, { replace: true })
    }
  }, [
    data,
    isFetching,
    isError,
    dataUpdatedAt,
    errorUpdatedAt,
    openUserId,
    page,
    perPage,
    role,
    search,
    status,
    onStateChange,
  ])

  // What the region shows, in this order: waiting; no permission; reading error; out of
  // range; empty; content. Rows on screen stay when a reading made again fails, and a line
  // says so (issue #98).
  // A reading held with no network is neither fetching nor answered: it still waits, and
  // never reads as an empty list.
  const hasRows = data !== undefined
  const retrying = retryOf === listKey && fetchStatus !== 'idle'
  // The wait shows only when the answer is late, and then stays the minimum time. With rows
  // on screen "Tentar de novo" reads again under them, with no wait.
  const waiting = useHeldWait(isPending || (retrying && !hasRows))
  const firstFailed = isError && !hasRows
  const forbidden = firstFailed && isAxiosError(error) && error.response?.status === 403
  const readError = firstFailed && !forbidden
  // With the sheet open only the sheet speaks: the list says nothing, under it, of its own
  // failure (issue #98); closed, it says its own.
  const refreshFailed = isError && hasRows && !waiting && !underSheet
  const blank = underSheet && firstFailed && !waiting
  const emptyPage = !isError && !!data && data.users.length === 0 && data.total > 0
  // After a delete, the page that emptied is on its way to the last one that exists (the
  // effect above): until it gets there the region waits, and never says "out of range".
  const settlingDelete = emptyPage && peekDeletion() !== null
  const outOfRange = emptyPage && !settlingDelete
  const showRetry = (readError && !waiting && !underSheet) || refreshFailed

  function retry() {
    // with rows on screen the region does not wait: the button of the line keeps the focus
    retryHadFocus.current = !hasRows && document.activeElement === retryRef.current
    // The button leaves the tree while the region waits: the focus goes to the title of
    // the list, so it does not fall on the body.
    if (retryHadFocus.current) titleRef.current?.focus()
    setRetryOf(listKey)
    void refetch().finally(() => setRetryOf(null))
  }

  // The retry failed again: the button is back, and takes the focus it had, unless the
  // focus has gone elsewhere meanwhile. When the retry works, the focus stays on the title.
  useEffect(() => {
    if (waiting || !retryHadFocus.current) return
    retryHadFocus.current = false
    if (showRetry && document.activeElement === titleRef.current) retryRef.current?.focus()
  }, [waiting, showRetry])

  // The button also leaves when the reading under it works (the line over the rows goes
  // away) or brings another state: if the focus was on it, it goes to the title, not to
  // the body, as in the regions of `useReadRegion` (review of issue #98).
  const retryFocused = useRef(false)
  useEffect(() => {
    if (showRetry || !retryFocused.current) return
    retryFocused.current = false
    if (!document.activeElement || document.activeElement === document.body) {
      titleRef.current?.focus()
    }
  }, [showRetry])
  const retryProps = {
    ref: retryRef,
    onClick: retry,
    onFocus: () => {
      retryFocused.current = true
    },
    onBlur: () => {
      retryFocused.current = false
    },
  }

  // A page or a size asked from the footer whose reading fails: the footer leaves with the
  // focus on the control used, and the focus goes to the title, not to the body (review of
  // issue #98). The working answer is the footer's to take care of (`DataTable`).
  const footerAsked = useRef(false)
  useEffect(() => {
    if (!footerAsked.current || waiting) return
    if (!firstFailed && isFetching) return
    footerAsked.current = false
    if (!firstFailed) return
    const active = document.activeElement
    const free =
      !active ||
      active === document.body ||
      (active instanceof HTMLButtonElement && active.disabled)
    if (free) titleRef.current?.focus()
  }, [waiting, firstFailed, isFetching])

  let message: RegionMessage | undefined
  if (blank) {
    message = undefined
  } else if (forbidden) {
    message = { text: REGION_TEXTS.forbidden }
  } else if (readError) {
    message = {
      text: REGION_TEXTS.readError,
      role: 'alert',
      tone: 'danger',
      action: <RegionRetry {...retryProps} />,
    }
  } else if (outOfRange) {
    message = { text: REGION_TEXTS.outOfRange }
  }
  // The footer needs the total: it shows only over content and over a page out of range.
  // While another page of the same list is read it stays, with the last total of these
  // filters, so the control of the footer that was used keeps the focus (issue #98).
  const filtersKey = JSON.stringify([role, search, status])
  const [lastTotal, setLastTotal] = useState<{ key: string; total: number } | null>(null)
  if (data && !isError && (lastTotal?.key !== filtersKey || lastTotal.total !== data.total)) {
    setLastTotal({ key: filtersKey, total: data.total })
  }
  const keptTotal = lastTotal?.key === filtersKey ? lastTotal.total : undefined
  const footerTotal = settlingDelete || firstFailed ? undefined : waiting ? keptTotal : data?.total

  // After a delete by the trash, the focus goes to the eye of the row that took the place
  // of the person (the last row, when it was the last), or to the title when the list is
  // left empty (issue #98): once the reading made after the delete has answered and the
  // page has settled. It is given only if nobody took it meanwhile.
  const focusAfterDelete = useRef<{ index: number; at: number } | null>(null)
  useEffect(() => {
    const owed = focusAfterDelete.current
    // the confirmation is still on its way out: its button still has the focus
    const dialogOpen = deleteTarget !== null
    if (!owed || dialogOpen || waiting || settlingDelete || isFetching || dataUpdatedAt < owed.at)
      return
    focusAfterDelete.current = null
    // free: on the page, or still in the confirmation that is closing
    const active = document.activeElement
    const free = !active || active === document.body || active.closest('[role="alertdialog"]')
    if (!free) return
    const eyes = [...(rootRef.current?.querySelectorAll<HTMLElement>('[data-user-eye]') ?? [])]
    ;(eyes[Math.min(owed.index, eyes.length - 1)] ?? titleRef.current)?.focus()
  }, [deleteTarget, waiting, settlingDelete, isFetching, dataUpdatedAt])

  function navigate(patch: Partial<UsersListState>) {
    if (patch.page !== undefined || patch.perPage !== undefined) {
      footerAsked.current = true
    }
    if (patch.perPage !== undefined) {
      useUIPreferencesStore.getState().setUsersPerPage(patch.perPage)
    }
    onStateChange({ page, perPage, role, search, status, ...patch })
  }

  // The same columns from one render to the next: a cell is drawn by its function, and a
  // new function would mount every cell again, taking the focus away from the trash can
  // or the eye that had it (the confirmation gives the focus back to who opened it).
  const currentUserId = currentUser?.id
  const columns = useMemo<ColumnDef<User>[]>(
    () => [
      {
        id: 'view',
        header: '',
        cell: ({ row }) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to="/users/$id"
                params={{ id: row.original.id }}
                className="users-icon-target"
                aria-label="Ver detalhes"
                data-user-eye={row.original.id}
              >
                <Eye aria-hidden="true" />
              </Link>
            </TooltipTrigger>
            <TooltipContent>Ver detalhes</TooltipContent>
          </Tooltip>
        ),
      },
      { accessorKey: 'name', header: 'Nome' },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => breakableEmail(row.original.email),
      },
      {
        accessorKey: 'role',
        header: 'Perfil',
        cell: ({ row }) => <RoleBadge role={row.original.role} />,
      },
      {
        id: 'validated',
        header: 'Validado',
        cell: ({ row }) => (
          <ValidatedWord
            validated={!!row.original.validated_at}
            muted={!!row.original.deleted_at}
          />
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge deletedAt={row.original.deleted_at} />,
      },
      {
        accessorKey: 'created_at',
        header: 'Criado em',
        cell: ({ row }) => new Date(row.original.created_at).toLocaleDateString('pt-BR'),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const user = row.original
          if (user.deleted_at) return null
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <button
                    type="button"
                    className="users-icon-target"
                    data-danger=""
                    disabled={currentUserId === user.id}
                    aria-label="Excluir"
                    onClick={() => {
                      setDeleteTarget({ id: user.id, name: user.name })
                      setDeleteName(user.name)
                      // the confirmation of one person never says the failure of another
                      setDeleteError(null)
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {currentUserId === user.id ? 'Você não pode excluir sua própria conta' : 'Excluir'}
              </TooltipContent>
            </Tooltip>
          )
        },
      },
    ],
    [currentUserId],
  )

  function confirmDelete() {
    if (!deleteTarget) return
    const { id } = deleteTarget
    const index = data?.users.findIndex((user) => user.id === id) ?? -1
    setDeleteError(null)
    deleteUser.mutate(id, {
      onSuccess: () => {
        setDeleteTarget(null)
        focusAfterDelete.current = { index: Math.max(0, index), at: Date.now() }
        // The person open in the sheet was deleted by the trash can of the list:
        // the same destination as deleting from the sheet.
        if (sheet?.openUserId === id) {
          setReturnFocus({ kind: 'title' })
          // Nothing to ask about an edit left open on a person who no longer exists.
          router.navigate({ to: '/users', search: returnDestination(), ignoreBlocker: true })
        }
      },
      onError: () => setDeleteError(REGION_TEXTS.deleteUserError),
    })
  }

  return (
    <div ref={rootRef} className="users-list">
      <PageLayout
        title="Usuários"
        titleAs={underSheet ? 'div' : 'h1'}
        titleProps={{ ref: titleRef, tabIndex: -1, className: 'users-page-title' }}
        actions={
          <div {...controlsOut}>
            <Button onClick={() => setCreateOpen(true)}>Novo Usuário</Button>
          </div>
        }
      >
        {/* 16 px from the page header to the filters and from the filters to the table:
            the page layout gives 24 px between its blocks, and this one takes 8 back */}
        <div className="-mt-2 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row" {...controlsOut}>
            <SearchField
              aria-label="Busca"
              placeholder="Buscar por nome ou email..."
              className="sm:min-w-[200px] sm:flex-1"
              defaultValue={search ?? ''}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  navigate({ search: e.currentTarget.value || undefined, page: 1 })
                }
              }}
            />
            <Select
              value={role ?? 'all'}
              onValueChange={(v) =>
                navigate({ role: v === 'all' ? undefined : (v as User['role']), page: 1 })
              }
            >
              <SelectTrigger size="sm" className="w-full sm:w-40" aria-label="Filtrar por perfil">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="MEMBER">Member</SelectItem>
                <SelectItem value="USER">User</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(v) => navigate({ status: v as typeof status, page: 1 })}
            >
              <SelectTrigger size="sm" className="w-full sm:w-40" aria-label="Filtrar por status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="deleted">Deletados</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {refreshFailed && (
            // 16 px under the filters and over the table, by the gap of the column
            <RefreshNotice retryProps={retryProps} />
          )}

          <DataTable
            columns={columns}
            data={data?.users ?? []}
            isLoading={waiting || settlingDelete}
            blank={blank}
            rowCount={footerTotal}
            message={message}
            pagination={{
              page,
              pageSize: perPage,
              onPageChange: (p) => navigate({ page: p }),
              onPageSizeChange: (size) => navigate({ perPage: size, page: 1 }),
            }}
            // the class is only the mark the tests read: the skin of the open row is the table's
            rowClassName={(row) => (row.id === sheet?.openUserId ? 'users-row-open' : '')}
            isRowOpen={(row) => row.id === sheet?.openUserId}
            rowTitleColumn="name"
            context={sheet?.layout === 'covered'}
            isRowMuted={(row) => !!row.deleted_at}
            columnAttrs={(columnId) => ({
              className: COLUMN_CLASS[columnId],
              'data-label': COLUMN_LABEL[columnId],
              ...(access?.hiddenColumns.includes(columnId) ? OUT_OF_TREE : undefined),
            })}
            paginationAttrs={controlsOut}
            emptyState={{ text: REGION_TEXTS.noUsers, secondary: REGION_TEXTS.noUsersHint }}
          />
        </div>

        <ConfirmDialog
          open={!!deleteTarget}
          onOpenChange={(open) => {
            // the sentence stays while the dialog fades out: the trash clears it on opening
            if (!open) setDeleteTarget(null)
          }}
          title="Excluir usuário"
          description={`Tem certeza que deseja excluir ${deleteName}?`}
          confirmLabel="Excluir"
          variant="destructive"
          isPending={deleteUser.isPending}
          error={deleteError}
          onConfirm={confirmDelete}
        />

        <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      </PageLayout>
    </div>
  )
}
