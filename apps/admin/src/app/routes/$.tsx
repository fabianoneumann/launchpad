import { createFileRoute } from '@tanstack/react-router'
import { EntrySheet } from '@/components/layout/EntrySheet'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/$')({
  component: NotFoundPage,
})

function NotFoundPage() {
  return (
    <EntrySheet brand title="404" description="Página não encontrada">
      <div className="flex">
        <Button asChild>
          <a href="/dashboard">Voltar ao painel</a>
        </Button>
      </div>
    </EntrySheet>
  )
}
