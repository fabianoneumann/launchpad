import { Skeleton } from '@/components/ui/skeleton'

/**
 * What the window shows while the session is being renewed: the plane of the drawer (the
 * `body`) and one block where the page title will be. No menu, no top bar and no text:
 * the session does not exist yet. The router draws it only when the renewal is late and
 * holds it the minimum time (`pendingMs` and `pendingMinMs` of the routes, from
 * `lib/wait-timing.ts`), so the block itself has no delay.
 */
export function SessionOpening() {
  return (
    <div className="session-opening" aria-busy="true">
      {/* the pulse of a wait, with no delay of its own (`styles/wait.css`) */}
      <Skeleton className="wait-block h-[30px] w-60" />
    </div>
  )
}
