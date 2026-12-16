import { proofOpensAlone } from '@/dev/proof'
import { Route } from '@/app/routes/_layout/users/$id'
import { listMemory, NO_ORIGIN_STATE, useListMemory } from '../lib/list-memory'
import { listAccessFor, useSheetLayout } from '../lib/sheet-layout'
import { UserDetailPage } from './UserDetailPage'
import { UsersList } from './UsersList'
import { UsersStage } from './UsersStage'

/**
 * The route `/users/$id`: the user sheet and, from 1024 px up, the list under or beside it.
 * The list shows the state kept in memory or, with the memory empty, the state without
 * origin; the address never gains a parameter. The sheet keeps its place in the tree in
 * the three drawings, so resizing does not remount it.
 */
export function UserSheetPage() {
  const { id } = Route.useParams()
  const layout = useSheetLayout()
  const memory = useListMemory()
  const showList = listAccessFor(layout).drawn && !(memory === null && proofOpensAlone())

  return (
    <UsersStage layout={layout}>
      {showList && (
        <UsersList
          state={memory ?? NO_ORIGIN_STATE}
          onStateChange={listMemory.set}
          sheet={{ openUserId: id, layout }}
        />
      )}
      {/* One sheet per person: an open edit never follows to the next person. Resizing
          keeps the key, so the sheet is not remounted by a change of drawing. */}
      <UserDetailPage key={id} />
    </UsersStage>
  )
}
