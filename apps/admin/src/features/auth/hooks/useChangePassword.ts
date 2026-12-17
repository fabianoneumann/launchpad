import { useMutation } from '@tanstack/react-query'
import { router } from '@/app/router'
import { changePassword } from '../api/auth.api'
import { useAuthStore } from '../store/auth-store'

export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      useAuthStore.getState().clearSession()
      router.navigate({ to: '/login' })
    },
  })
}
