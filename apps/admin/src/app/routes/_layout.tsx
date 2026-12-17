import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { AppShell } from '@/components/layout/AppShell'
import { SessionOpening } from '@/components/layout/SessionOpening'
import { WAIT_DELAY_MS, WAIT_MIN_MS } from '@/lib/wait-timing'
import { api } from '@/lib/api/client'
import type { AuthUser } from '@/features/auth/types'

export const Route = createFileRoute('/_layout')({
  beforeLoad: async ({ location }) => {
    if (useAuthStore.getState().isAuthenticated) return

    try {
      const { data: tokenData } = await api.patch<{ token: string; user: AuthUser }>(
        '/auth/token/refresh',
      )
      useAuthStore.getState().setSession(tokenData.user, tokenData.token)
    } catch {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: AppShell,
  // While the session is being renewed there is no menu and no top bar to show. The wait
  // shows only when the renewal is late, and then stays the minimum time (issue #98).
  pendingComponent: SessionOpening,
  pendingMs: WAIT_DELAY_MS,
  pendingMinMs: WAIT_MIN_MS,
})
