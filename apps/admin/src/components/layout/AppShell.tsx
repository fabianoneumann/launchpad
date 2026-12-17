import { useRef, useState } from 'react'
import { Outlet } from '@tanstack/react-router'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  // The drawer is opened from the top bar, not by a trigger of its own: when it closes,
  // the focus is handed back to the button that opened it.
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  return (
    <div className="flex min-h-screen w-full">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        returnFocusTo={menuButtonRef}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onMenuClick={() => setMobileOpen(true)} menuButtonRef={menuButtonRef} />
        <main className="app-main flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
