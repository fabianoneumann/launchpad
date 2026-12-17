import type { Ref } from 'react'
import { Menu } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/ThemeToggle'

interface TopBarProps {
  onMenuClick: () => void
  menuButtonRef?: Ref<HTMLButtonElement>
}

export function TopBar({ onMenuClick, menuButtonRef }: TopBarProps) {
  const user = useAuthStore((s) => s.user)
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD'

  return (
    <header className="app-top flex items-center justify-between">
      <Button
        ref={menuButtonRef}
        variant="ghost"
        size="icon-xs"
        className="lg:hidden"
        aria-label="Abrir menu"
        onClick={onMenuClick}
      >
        <Menu className="size-4" aria-hidden="true" />
      </Button>
      <div className="ml-auto flex items-center gap-3">
        <ThemeToggle />
        <div className="flex items-center gap-2">
          <div className="app-top-initials flex items-center justify-center">{initials}</div>
          <span className="hidden sm:block">
            <span className="app-top-name">{user?.name ?? 'Admin'}</span>
          </span>
        </div>
      </div>
    </header>
  )
}
