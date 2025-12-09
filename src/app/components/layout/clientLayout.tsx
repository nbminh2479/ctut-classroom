import SidebarShell from './sidebar'
import { ReactNode } from 'react'
import MobileTopbar from './mobileTopbar'

export default function ClientLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Topbar hiển thị trên mobile */}
      <MobileTopbar />
      <div className="flex flex-1 min-h-0 w-full overflow-hidden">
        <SidebarShell />

        <main className="flex-1 bg-blue-800 min-w-0 overflow-auto w-0">
          {children}
        </main>
      </div>
    </div>
  )
}
