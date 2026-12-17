import { BarChart3, CreditCard, LayoutDashboard, LogOut, UserCircle, Users } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useState, type RefObject } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { logoutAdmin } from '@/features/auth/api/auth.api'
import { useAuthStore } from '@/features/auth/store/auth-store'
import { router } from '@/app/router'
import { PRODUCT_NAME } from '@/lib/product'

interface NavItem {
  label: string
  icon: LucideIcon
  to?: string
  disabled?: boolean
}

interface NavSection {
  label: string
  items: NavItem[]
}

const navSections: NavSection[] = [
  {
    label: 'Geral',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Usuários',
    items: [{ label: 'Usuários', to: '/users', icon: Users }],
  },
  {
    label: 'Operações',
    items: [{ label: 'Relatórios', icon: BarChart3, disabled: true }],
  },
  {
    label: 'Financeiro',
    items: [{ label: 'Pagamentos', icon: CreditCard, disabled: true }],
  },
]

function SidebarContent() {
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function handleLogout() {
    await logoutAdmin().catch(() => {})
    useAuthStore.getState().clearSession()
    router.navigate({ to: '/login' })
  }

  return (
    <div className="app-menu flex h-full flex-col">
      <p className="app-menu-brand">{PRODUCT_NAME}</p>

      <nav className="min-h-0 flex-1 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.label} className="app-menu-section">
            <p className="app-menu-label">{section.label}</p>
            {section.items.map((item) =>
              item.disabled || !item.to ? (
                // Not yet there: plain text, with no role, out of the Tab order.
                <span key={item.label} className="menu-item" data-soon="">
                  <item.icon aria-hidden="true" />
                  <span className="menu-item-text">
                    <span>{item.label}</span>
                    <span className="menu-item-soon">Em breve</span>
                  </span>
                </span>
              ) : (
                // The router writes aria-current="page" on the link of the page shown.
                <Link key={item.label} to={item.to} className="menu-item">
                  <item.icon aria-hidden="true" />
                  {item.label}
                </Link>
              ),
            )}
          </div>
        ))}
      </nav>

      <div className="app-menu-foot">
        <p className="app-menu-label">Configurações</p>
        <Link to="/profile" className="menu-item">
          <UserCircle aria-hidden="true" />
          Meu Perfil
        </Link>
        <button type="button" className="menu-item" onClick={() => setConfirmOpen(true)}>
          <LogOut aria-hidden="true" />
          Sair
        </button>
      </div>
      {/* Leaving deletes nothing: the confirmation is the main button, not the danger one. */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar saída"
        description="Tem certeza que deseja sair do painel?"
        confirmLabel="Sair"
        onConfirm={handleLogout}
      />
    </div>
  )
}

interface SidebarProps {
  mobileOpen: boolean
  onClose: () => void
  /** Who gets the focus back when the drawer closes: the button that opened it. */
  returnFocusTo?: RefObject<HTMLElement | null>
}

export function Sidebar({ mobileOpen, onClose, returnFocusTo }: SidebarProps) {
  return (
    <>
      {/* From 1024 px up: fixed, from the top to the foot */}
      <aside className="sticky top-0 hidden h-screen w-(--u-menu) shrink-0 flex-col overflow-hidden lg:flex">
        <SidebarContent />
      </aside>

      {/* Under 1024 px: the drawer of the menu, over the veil */}
      <Sheet open={mobileOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="left"
          className="w-(--u-menu) p-0"
          // The drawer opens with the focus on the first item of the menu: left to the base
          // component, the first focus skips the links and lands on the last button.
          onOpenAutoFocus={(event) => {
            const first = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
              'a.menu-item',
            )
            if (!first) return
            event.preventDefault()
            first.focus()
          }}
          onCloseAutoFocus={(event) => {
            if (!returnFocusTo?.current) return
            event.preventDefault()
            returnFocusTo.current.focus()
          }}
        >
          <SidebarContent />
        </SheetContent>
      </Sheet>
    </>
  )
}
