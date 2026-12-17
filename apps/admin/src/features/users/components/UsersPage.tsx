import { useEffect } from 'react'
import { router } from '@/app/router'
import { Route } from '@/app/routes/_layout/users/'
import { listMemory } from '../lib/list-memory'
import { UsersList } from './UsersList'
import { UsersStage } from './UsersStage'

/** The route `/users`: the state of the list lives in the address. */
export function UsersPage() {
  const { page, perPage, role, search, status } = Route.useSearch()

  // The memory holds the last state shown here; the sheet goes back to it.
  useEffect(() => {
    listMemory.set({ page, perPage, role, search, status })
  }, [page, perPage, role, search, status])

  return (
    <UsersStage>
      <UsersList
        state={{ page, perPage, role, search, status }}
        onStateChange={(next, options) =>
          router.navigate({
            to: '/users',
            search: next,
            // a corrected page swaps the entry, so the back button never lands on it
            ...(options?.replace ? { replace: true } : undefined),
          })
        }
      />
    </UsersStage>
  )
}
