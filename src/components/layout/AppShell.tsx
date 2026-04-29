import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { AnimatedBackground } from './AnimatedBackground'
import { UploadZone } from '@/components/assets/UploadZone'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { useUIStore } from '@/stores/uiStore'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

export function AppShell() {
  const { isSidebarOpen } = useUIStore()
  const isMobile = useIsMobile()

  return (
    <div className="h-screen overflow-hidden">
      <AnimatedBackground className="blur-2xl scale-125" />
      <Sidebar />
      <main
        className={cn(
          'h-screen flex flex-col overflow-auto transition-[margin] duration-200 ease-out',
          isMobile ? 'ml-0' : (isSidebarOpen ? 'ml-64' : 'ml-16')
        )}
      >
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <UploadZone />
    </div>
  )
}
