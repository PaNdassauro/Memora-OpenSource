import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { useProfile, useUpdateProfile } from '@/hooks/useProfile'

type ThemeValue = 'light' | 'dark' | 'system'

export function useSyncedTheme() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const { data: profile } = useProfile()
  const updateProfile = useUpdateProfile()
  const syncedRef = useRef(false)

  useEffect(() => {
    if (syncedRef.current) return
    if (!profile) return
    const dbTheme = profile.theme
    if (dbTheme && dbTheme !== theme) {
      setTheme(dbTheme)
    }
    syncedRef.current = true
  }, [profile, theme, setTheme])

  const setThemePersistent = (value: string) => {
    setTheme(value)
    if (value === 'light' || value === 'dark' || value === 'system') {
      updateProfile.mutate({ theme: value as ThemeValue })
    }
  }

  return { theme, setTheme: setThemePersistent, resolvedTheme }
}
