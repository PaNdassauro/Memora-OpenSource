import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { Toaster } from '@/components/ui/sonner'
import { AppShell } from '@/components/layout/AppShell'
import { HomePage } from '@/pages/HomePage'
import { AlbumsPage } from '@/pages/AlbumsPage'
import { AlbumDetailPage } from '@/pages/AlbumDetailPage'
import { MapPage } from '@/pages/MapPage'
import { FavoritesPage } from '@/pages/FavoritesPage'
import { ArchivePage } from '@/pages/ArchivePage'
import { TrashPage } from '@/pages/TrashPage'
import { SearchPage } from '@/pages/SearchPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { BulkImportPage } from '@/pages/BulkImportPage'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { PersonDetailPage } from '@/pages/PersonDetailPage'
import { FacesAdminPage } from '@/pages/FacesAdminPage'
import { AuthPage } from '@/pages/AuthPage'
import { AuthCallbackPage } from '@/pages/AuthCallbackPage'
import { useAuthStore } from '@/stores/authStore'
import { supabase } from '@/lib/supabase'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
})

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isHydrated = useAuthStore((s) => s.isHydrated)

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Carregando...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  return <>{children}</>
}

function App() {
  const hydrate = useAuthStore((s) => s.hydrate)
  const setSession = useAuthStore((s) => s.setSession)

  useEffect(() => {
    void hydrate()
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }, [hydrate, setSession])

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" storageKey="memora-theme">
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<HomePage />} />
            <Route path="/albums" element={<AlbumsPage />} />
            <Route path="/albums/:albumId" element={<AlbumDetailPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route path="/trash" element={<TrashPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/import" element={<BulkImportPage />} />
            <Route path="/people/:personId" element={<PersonDetailPage />} />
            <Route path="/admin/faces" element={<FacesAdminPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="bottom-right" richColors />
    </QueryClientProvider>
    </ThemeProvider>
  )
}

export default App
