import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useSyncedTheme } from '@/hooks/useSyncedTheme'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import {
  Images,
  FolderHeart,
  MapPin,
  Star,
  Archive,
  Trash2,
  Plus,
  Settings,
  ChevronLeft,
  FileArchive,
  ClipboardList,
  Sun,
  Moon,
} from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { t } from '@/lib/i18n'

function ThemeSlider() {
  const { resolvedTheme, setTheme } = useSyncedTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  if (!mounted) return null

  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Modo claro' : 'Modo escuro'}
      title={isDark ? 'Modo claro' : 'Modo escuro'}
      className="relative h-7 w-12 flex-shrink-0 rounded-full bg-muted/60 border border-border/50 transition-colors hover:bg-muted"
    >
      <span
        className={cn(
          'absolute top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 backdrop-blur transition-all duration-300',
          isDark ? 'left-[calc(100%-1.625rem)]' : 'left-0.5'
        )}
      >
        {isDark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
      </span>
    </button>
  )
}

const navItems = [
  { to: '/', icon: Images, label: t.nav.photos },
  { to: '/albums', icon: FolderHeart, label: t.nav.albums },
  { to: '/map', icon: MapPin, label: t.nav.map },
  { to: '/favorites', icon: Star, label: t.nav.favorites },
  { to: '/templates', icon: ClipboardList, label: t.nav.templates },
  { to: '/archive', icon: Archive, label: t.nav.archive },
  { to: '/trash', icon: Trash2, label: t.nav.trash },
  { to: '/import', icon: FileArchive, label: t.bulkImport.title },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { isSidebarOpen, toggleSidebar, setUploadModalOpen } = useUIStore()
  const isMobile = useIsMobile()

  const handleUpload = () => {
    setUploadModalOpen(true)
    onNavigate?.()
  }

  const handleNavClick = () => {
    onNavigate?.()
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        {(isSidebarOpen || isMobile) ? (
          <div className="flex items-center gap-2">
            <img src="/memora-logo.png" alt="Memora" className="h-7 w-7" />
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">{t.appName}</h1>
          </div>
        ) : (
          <img src="/memora-logo.png" alt="Memora" className="h-7 w-7 mx-auto" />
        )}
        {!isMobile && (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className={cn(!isSidebarOpen && 'mx-auto')}
          >
            <ChevronLeft
              className={cn(
                'h-4 w-4 transition-transform',
                !isSidebarOpen && 'rotate-180'
              )}
            />
          </Button>
        )}
      </div>

      {/* Upload Button */}
      <div className="p-4">
        <Button
          onClick={handleUpload}
          className={cn('w-full', !isSidebarOpen && !isMobile && 'px-0')}
        >
          <Plus className="h-4 w-4" />
          {(isSidebarOpen || isMobile) && <span className="ml-2">{t.actions.upload}</span>}
        </Button>
      </div>

      <div className="mx-4 border-t border-white/10" />

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2 py-4">
        <nav className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={handleNavClick}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200',
                  'hover:bg-white/5 hover:text-foreground',
                  isActive
                    ? 'bg-primary/10 text-foreground border-l-2 border-primary shadow-sm'
                    : 'text-muted-foreground border-l-2 border-transparent',
                  !isSidebarOpen && !isMobile && 'justify-center px-0 border-l-0'
                )
              }
            >
              <item.icon className={cn('h-4 w-4 flex-shrink-0 transition-transform duration-200')} />
              {(isSidebarOpen || isMobile) && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </ScrollArea>

      <div className="mx-4 border-t border-white/10" />

      {/* Settings + Theme */}
      <div className="p-2">
        <div className={cn('flex items-center gap-2', !isSidebarOpen && !isMobile && 'flex-col')}>
          <NavLink
            to="/settings"
            onClick={handleNavClick}
            className={({ isActive }) =>
              cn(
                'flex flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200',
                'hover:bg-white/5 hover:text-foreground',
                isActive
                  ? 'bg-primary/10 text-foreground border-l-2 border-primary shadow-sm'
                  : 'text-muted-foreground border-l-2 border-transparent',
                !isSidebarOpen && !isMobile && 'justify-center px-0 border-l-0 w-full'
              )
            }
          >
            <Settings className="h-4 w-4 flex-shrink-0" />
            {(isSidebarOpen || isMobile) && <span>{t.nav.settings}</span>}
          </NavLink>
          <ThemeSlider />
        </div>
      </div>
    </div>
  )
}

export function Sidebar() {
  const { isSidebarOpen, isMobileSidebarOpen, setMobileSidebarOpen } = useUIStore()
  const isMobile = useIsMobile()

  // Mobile: Sheet drawer
  if (isMobile) {
    return (
      <Sheet open={isMobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SidebarContent onNavigate={() => setMobileSidebarOpen(false)} />
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: Fixed sidebar with glass effect
  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 h-screen transition-[width,transform] duration-200 ease-out',
        'bg-background/60 backdrop-blur-xl border-r border-white/10',
        isSidebarOpen ? 'w-64' : 'w-16'
      )}
    >
      <SidebarContent />
    </aside>
  )
}
