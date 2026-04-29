import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AnimatedBackground } from '@/components/layout/AnimatedBackground'
import { useAuthStore } from '@/stores/authStore'
import { t } from '@/lib/i18n'

const ERROR_MESSAGES: Record<string, string> = {
  callback_falhou: t.auth.errorCallbackFailed,
}

type Mode = 'sign-in' | 'sign-up'

export function AuthPage() {
  const user = useAuthStore((s) => s.user)
  const isHydrated = useAuthStore((s) => s.isHydrated)
  const signInWithPassword = useAuthStore((s) => s.signInWithPassword)
  const signUpWithPassword = useAuthStore((s) => s.signUpWithPassword)
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const errorKey = params.get('error')
  const errorMessage = errorKey ? ERROR_MESSAGES[errorKey] ?? errorKey : null

  if (isHydrated && user) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setInfo(null)
    setIsLoading(true)
    try {
      if (mode === 'sign-in') {
        await signInWithPassword(email.trim(), password)
      } else {
        const result = await signUpWithPassword(email.trim(), password, displayName.trim() || undefined)
        if (result.needsEmailConfirmation) {
          setInfo(t.auth.signUpCheckEmail)
        }
      }
    } catch (err) {
      console.error('[auth] failed', err)
      const message = err instanceof Error ? err.message : t.auth.errorGeneric
      setFormError(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <AnimatedBackground />
      <Card className="w-full max-w-md bg-background/80 backdrop-blur-xl border-white/10 shadow-2xl">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center gap-3 mb-4">
            <img src="/memora-logo.png" alt="Memora" className="h-10 w-10" />
            <h1 className="text-3xl font-bold tracking-tight">{t.appName}</h1>
          </div>
          <CardTitle className="text-2xl text-center">
            {mode === 'sign-in' ? t.auth.title : t.auth.signUpTitle}
          </CardTitle>
          <CardDescription className="text-center">
            {mode === 'sign-in' ? t.auth.subtitle : t.auth.signUpSubtitle}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {errorMessage && (
              <div className="text-sm text-destructive text-center">{errorMessage}</div>
            )}
            {formError && (
              <div className="text-sm text-destructive text-center">{formError}</div>
            )}
            {info && (
              <div className="text-sm text-muted-foreground text-center">{info}</div>
            )}
            {mode === 'sign-up' && (
              <div className="space-y-2">
                <Label htmlFor="displayName">{t.auth.displayName}</Label>
                <Input
                  id="displayName"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t.auth.displayNamePlaceholder}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">{t.auth.email}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t.auth.password}</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading
                ? t.auth.loading
                : mode === 'sign-in'
                ? t.auth.enter
                : t.auth.createAccount}
            </Button>
            <button
              type="button"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => {
                setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
                setFormError(null)
                setInfo(null)
              }}
            >
              {mode === 'sign-in' ? t.auth.switchToSignUp : t.auth.switchToSignIn}
            </button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
