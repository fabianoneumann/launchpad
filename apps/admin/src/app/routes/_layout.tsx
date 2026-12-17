import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { AppShell } from '@/components/layout/AppShell'
import { SessionOpening } from '@/components/layout/SessionOpening'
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
  // While the session is being renewed there is no menu and no top bar to show. The
  // component holds the 400 ms itself, and nothing keeps it on the screen once the answer
  // comes (the router's defaults are 1000 ms of wait and 500 ms of minimum display).
  pendingComponent: SessionOpening,
  pendingMs: 0,
  pendingMinMs: 0,
})
