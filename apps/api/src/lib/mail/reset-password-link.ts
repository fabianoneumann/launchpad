import { env } from '@/env'

/**
 * Path of the "reset password" screen in the admin panel
 * (`apps/admin/src/app/routes/reset-password.tsx`). The password recovery email and the
 * invite email both send the person there; keep it in sync with that route.
 */
export const RESET_PASSWORD_PATH = '/reset-password'

export function buildResetPasswordLink(token: string): string {
  const appUrl = (env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '')

  return `${appUrl}${RESET_PASSWORD_PATH}?token=${token}`
}
