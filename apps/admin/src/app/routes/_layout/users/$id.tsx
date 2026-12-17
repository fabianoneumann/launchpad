import { createFileRoute } from '@tanstack/react-router'
import { UserSheetPage } from '@/features/users/components/UserSheetPage'

export const Route = createFileRoute('/_layout/users/$id')({
  component: UserSheetPage,
})
