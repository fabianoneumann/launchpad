import { createFileRoute } from '@tanstack/react-router'
import { EntrySheet } from '@/components/layout/EntrySheet'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/403')({
  component: ForbiddenPage,
})

function ForbiddenPage() {
  return (
    <EntrySheet brand title="403" description="Você não tem permissão para acessar esta página">
      <div className="flex">
        <Button asChild>
          <a href="/dashboard">Voltar ao painel</a>
        </Button>
      </div>
    </EntrySheet>
  )
}
