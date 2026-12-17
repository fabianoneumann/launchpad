import { createFileRoute, redirect, isRedirect } from '@tanstack/react-router'
import { z } from 'zod'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { SessionOpening } from '@/components/layout/SessionOpening'
import { WAIT_DELAY_MS, WAIT_MIN_MS } from '@/lib/wait-timing'
import { api } from '@/lib/api/client'
import type { AuthUser } from '@/features/auth/types'

export const Route = createFileRoute('/login')({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  beforeLoad: async ({ search }) => {
    if (useAuthStore.getState().isAuthenticated) {
      throw redirect({ to: '/dashboard' })
    }

    try {
      const { data: tokenData } = await api.patch<{ token: string; user: AuthUser }>(
        '/auth/token/refresh',
      )
      useAuthStore.getState().setSession(tokenData.user, tokenData.token)
      if (search.redirect?.startsWith('/')) {
        throw redirect({ href: search.redirect })
      } else {
        throw redirect({ to: '/dashboard' })
      }
    } catch (err) {
      if (isRedirect(err)) throw err
      // Refresh failed — show login form
    }
  },
  component: LoginForm,
  // The same wait of the frame (`_layout`): while the session is being renewed nothing of
  // the login is drawn; when the renewal is late, the block, held the minimum time.
  pendingComponent: SessionOpening,
  pendingMs: WAIT_DELAY_MS,
  pendingMinMs: WAIT_MIN_MS,
})
