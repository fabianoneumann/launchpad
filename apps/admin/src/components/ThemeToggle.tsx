import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'

export function ThemeToggle() {
  const { setTheme, theme } = useTheme()

  return (
    <Button
      variant="ghost"
      size="icon-xs"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
    >
      {/* the sun in the light, the moon in the dark: they swap with no turn and no fade */}
      <Sun className="size-4 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 dark:block" aria-hidden="true" />
      <span className="sr-only">Alternar tema</span>
    </Button>
  )
}
