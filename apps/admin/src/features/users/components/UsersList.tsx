import { useEffect, useRef, useState } from 'react'
import { Eye, Plus, Trash2 } from 'lucide-react'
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
import { REGION_TEXTS } from '@/lib/region-texts'
import { EmptyState } from '@/components/shared/EmptyState'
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

interface UsersListProps {
  state: UsersListState
  /** `replace` asks `/users` to swap the history entry instead of adding one. */
  onStateChange: (next: UsersListState, options?: { replace?: boolean }) => void
  /** Present when the list is drawn under or beside the user sheet (`/users/$id`). */
  sheet?: { openUserId: string; layout: SheetLayout }
}

export function UsersList({ state, onStateChange, sheet }: UsersListProps) {
  const { page, perPage, role, search, status } = state
  const { data, isLoading, isError, isFetching, dataUpdatedAt, errorUpdatedAt } = useUsers({
    page,
    perPage,
    role,
    search,
    status,
  })
  const deleteUser = useDeleteUser()
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)
  // The name outlives the target, so the sentence does not change while the dialog closes.
  const [deleteName, setDeleteName] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const currentUser = useAuthStore((s) => s.user)
  const rootRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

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

  function navigate(patch: Partial<UsersListState>) {
    if (patch.perPage !== undefined) {
      useUIPreferencesStore.getState().setUsersPerPage(patch.perPage)
    }
    onStateChange({ page, perPage, role, search, status, ...patch })
  }

  const columns: ColumnDef<User>[] = [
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
        <ValidatedWord validated={!!row.original.validated_at} muted={!!row.original.deleted_at} />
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
                  disabled={currentUser?.id === user.id}
                  aria-label="Excluir"
                  onClick={() => {
                    setDeleteTarget({ id: user.id, name: user.name })
                    setDeleteName(user.name)
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {currentUser?.id === user.id ? 'Você não pode excluir sua própria conta' : 'Excluir'}
            </TooltipContent>
          </Tooltip>
        )
      },
    },
  ]

  function confirmDelete() {
    if (!deleteTarget) return
    const { id } = deleteTarget
    deleteUser.mutate(id, {
      onSuccess: () => {
        // The person open in the sheet was deleted by the trash can of the list:
        // the same destination as deleting from the sheet.
        if (sheet?.openUserId === id) {
          setReturnFocus({ kind: 'title' })
          // Nothing to ask about an edit left open on a person who no longer exists.
          router.navigate({ to: '/users', search: returnDestination(), ignoreBlocker: true })
        }
      },
      onSettled: () => setDeleteTarget(null),
    })
  }

  // With the sheet open, a failed reading leaves the plane of the list bare: the page
  // header and the filters stay, the table, the footer and the empty state do not.
  const showTable = !(underSheet && isError)

  return (
    <div ref={rootRef} className="users-list">
      <PageLayout
        title="Usuários"
        titleAs={underSheet ? 'div' : 'h1'}
        titleProps={{ ref: titleRef, tabIndex: -1, className: 'users-page-title' }}
        actions={
          <div {...controlsOut}>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Novo Usuário
            </Button>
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

          {showTable && (
            <DataTable
              columns={columns}
              data={data?.users ?? []}
              isLoading={isLoading}
              rowCount={data?.total}
              pagination={{
                page,
                pageSize: perPage,
                onPageChange: (p) => navigate({ page: p }),
                onPageSizeChange: (size) => navigate({ perPage: size, page: 1 }),
              }}
              rowClassName={(row) => (row.id === sheet?.openUserId ? 'users-row-open' : '')}
              isRowMuted={(row) => !!row.deleted_at}
              columnAttrs={(columnId) => ({
                className: COLUMN_CLASS[columnId],
                ...(access?.hiddenColumns.includes(columnId) ? OUT_OF_TREE : undefined),
              })}
              paginationAttrs={controlsOut}
              emptyState={
                <EmptyState title={REGION_TEXTS.noUsers} description={REGION_TEXTS.noUsersHint} />
              }
            />
          )}
        </div>

        <ConfirmDialog
          open={!!deleteTarget}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title="Excluir usuário"
          description={`Tem certeza que deseja excluir ${deleteName}?`}
          confirmLabel="Excluir"
          variant="destructive"
          isPending={deleteUser.isPending}
          onConfirm={confirmDelete}
        />

        <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />
      </PageLayout>
    </div>
  )
}
