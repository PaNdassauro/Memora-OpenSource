import { useState, useEffect } from 'react'
import { Header } from '@/components/layout/Header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StorageSection } from '@/components/settings/StorageSection'
import { AISection } from '@/components/settings/AISection'
import { useAuthStore } from '@/stores/authStore'
import { t } from '@/lib/i18n'
import { useBackfillLocations } from '@/hooks/useBackfillLocations'
import { useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { useSyncedTheme } from '@/hooks/useSyncedTheme'
import { User, Globe, Palette, Trash2, LogOut, MapPin, Loader2, BarChart3, Sun, Moon, Monitor } from 'lucide-react'

const themeOptions = [
  { value: 'light', label: t.settings.preferences.light, icon: Sun },
  { value: 'dark', label: t.settings.preferences.dark, icon: Moon },
  { value: 'system', label: t.settings.preferences.system, icon: Monitor },
] as const

export function SettingsPage() {
  const { logout } = useAuthStore()
  const { theme, setTheme } = useSyncedTheme()
  const { data: profile } = useProfile()
  const updateProfile = useUpdateProfile()
  const backfill = useBackfillLocations()
  const [mounted, setMounted] = useState(false)
  const [displayName, setDisplayName] = useState('')

  useEffect(() => setMounted(true), [])
  useEffect(() => {
    backfill.checkStats()
  }, [])

  useEffect(() => {
    if (profile?.display_name !== undefined && profile?.display_name !== null) {
      setDisplayName(profile.display_name)
    } else if (profile) {
      setDisplayName('')
    }
  }, [profile?.display_name])

  const handleDisplayNameBlur = () => {
    const trimmed = displayName.trim()
    if (trimmed === (profile?.display_name ?? '')) return
    updateProfile.mutate({ display_name: trimmed || null })
  }

  return (
    <div className="flex flex-col h-full">
      <Header title={t.settings.title} showSearch={false} showFilters={false} />

      <div className="flex-1 min-h-0 overflow-auto px-4 pt-1 pb-8">
        <div className="mx-auto max-w-2xl space-y-6">

          {/* Perfil */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4" />
                {t.settings.profile.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <label className="text-sm text-muted-foreground">
                {t.settings.profile.displayName}
              </label>
              <Input
                className="mt-1.5"
                placeholder={t.settings.profile.displayNamePlaceholder}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onBlur={handleDisplayNameBlur}
              />
            </CardContent>
          </Card>

          {/* Armazenamento */}
          <StorageSection />

          {/* Preferências */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Palette className="h-4 w-4" />
                {t.settings.preferences.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                  {t.settings.preferences.language}
                </div>
                <span className="text-sm text-muted-foreground">Português (Brasil)</span>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Palette className="h-3.5 w-3.5 text-muted-foreground" />
                  {t.settings.preferences.theme}
                </div>
                <div className="flex gap-2">
                  {mounted && themeOptions.map(({ value, label, icon: Icon }) => (
                    <Button
                      key={value}
                      variant={theme === value ? 'default' : 'outline'}
                      size="sm"
                      className="flex-1 gap-1.5"
                      onClick={() => setTheme(value)}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Lixeira */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trash2 className="h-4 w-4" />
                {t.settings.trash.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {t.settings.trash.autoDeleteInfo}
              </p>
              <p className="mt-1 text-xs text-muted-foreground/70">
                {t.settings.trash.managedByEdgeFunction}
              </p>
            </CardContent>
          </Card>

          {/* Localização */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4" />
                Localização
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Preencher cidade e país para fotos que já têm GPS mas estão sem essa informação.
              </p>

              {backfill.stats && (
                <div className="rounded-lg border bg-muted/50 p-3 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Diagnóstico
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Fotos com GPS: {backfill.stats.withGps}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Com cidade/país preenchido: {backfill.stats.withCountry}
                  </div>
                  <div className="text-sm font-medium">
                    Faltam preencher: {backfill.stats.needsBackfill}
                  </div>
                </div>
              )}

              {backfill.progress && (
                <div className="text-sm text-muted-foreground">
                  {backfill.progress.done}/{backfill.progress.total} processadas
                  {' '}&middot; {backfill.progress.updated} atualizadas
                  {backfill.progress.failed > 0 && ` · ${backfill.progress.failed} falharam`}
                </div>
              )}
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={backfill.start}
                  disabled={backfill.running}
                >
                  {backfill.running ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    'Preencher localizações'
                  )}
                </Button>
                {backfill.running && (
                  <Button variant="outline" onClick={backfill.cancel}>
                    Cancelar
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* IA */}
          <AISection />

          {/* Conta */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <LogOut className="h-4 w-4" />
                {t.settings.account.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted-foreground">
                {t.settings.account.logoutDescription}
              </p>
              <Button variant="destructive" onClick={logout}>
                {t.auth.logout}
              </Button>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  )
}
